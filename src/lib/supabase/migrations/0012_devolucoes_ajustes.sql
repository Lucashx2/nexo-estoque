-- Reintegra ao estoque um item devolvido pelo cliente.
create or replace function public.registrar_devolucao_cliente(
  p_movimento_origem_id uuid,
  p_quantidade numeric,
  p_documento_origem text,
  p_justificativa text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_produto_id uuid;
  v_local_id uuid;
  v_lote_id uuid;
  v_quantidade_original numeric(14, 3);
  v_quantidade_devolvida numeric(14, 3);
  v_custo_unitario numeric(14, 2);
  v_permite_fracionamento boolean;
  v_saldo_anterior numeric(14, 3);
  v_saldo_posterior numeric(14, 3);
  v_movimento_id uuid;
begin
  v_empresa_id := public.empresa_atual();

  if v_empresa_id is null then
    raise exception 'Usuário sem empresa ativa';
  end if;

  if not (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('operador')
  ) then
    raise exception 'Usuário sem permissão'
      using errcode = '42501';
  end if;

  if p_quantidade <= 0 then
    raise exception 'Quantidade inválida';
  end if;

  if nullif(trim(p_documento_origem), '') is null then
    raise exception 'Documento de origem obrigatório';
  end if;

  if nullif(trim(p_justificativa), '') is null then
    raise exception 'Justificativa obrigatória';
  end if;

  select
    movimento.produto_id,
    movimento.local_id,
    movimento.lote_id,
    movimento.quantidade,
    movimento.custo_unitario,
    unidade.permite_fracionamento
  into
    v_produto_id,
    v_local_id,
    v_lote_id,
    v_quantidade_original,
    v_custo_unitario,
    v_permite_fracionamento
  from public.movimentos_estoque as movimento
  inner join public.produtos as produto
    on produto.id = movimento.produto_id
  inner join public.unidades_medida as unidade
    on unidade.id = produto.unidade_medida_id
  where movimento.id = p_movimento_origem_id
    and movimento.empresa_id = v_empresa_id
    and movimento.tipo = 'saida'
  for update;

  if not found then
    raise exception 'Movimento de saída inválido';
  end if;

  if
    v_permite_fracionamento = false
    and p_quantidade <> trunc(p_quantidade)
  then
    raise exception 'A unidade não permite quantidade fracionada';
  end if;

  select coalesce(sum(quantidade), 0)
  into v_quantidade_devolvida
  from public.movimentos_estoque
  where movimento_origem_id =
    p_movimento_origem_id
    and tipo = 'devolucao_cliente';

  if
    v_quantidade_devolvida + p_quantidade >
    v_quantidade_original
  then
    raise exception 'Quantidade superior ao saldo devolvível';
  end if;

  select quantidade_atual
  into v_saldo_anterior
  from public.saldos_estoque
  where produto_id = v_produto_id
    and local_id = v_local_id
  for update;

  if not found then
    raise exception 'Saldo do produto não encontrado';
  end if;

  v_saldo_posterior :=
    v_saldo_anterior + p_quantidade;

  update public.saldos_estoque
  set
    quantidade_atual = v_saldo_posterior,
    atualizado_em = now()
  where produto_id = v_produto_id
    and local_id = v_local_id;

  if v_lote_id is not null then
    update public.lotes
    set quantidade_disponivel =
      quantidade_disponivel + p_quantidade
    where id = v_lote_id;
  end if;

  insert into public.movimentos_estoque (
    empresa_id,
    produto_id,
    local_id,
    lote_id,
    movimento_origem_id,
    usuario_id,
    tipo,
    quantidade,
    saldo_anterior,
    saldo_posterior,
    custo_unitario,
    documento_origem,
    justificativa
  )
  values (
    v_empresa_id,
    v_produto_id,
    v_local_id,
    v_lote_id,
    p_movimento_origem_id,
    auth.uid(),
    'devolucao_cliente',
    p_quantidade,
    v_saldo_anterior,
    v_saldo_posterior,
    v_custo_unitario,
    trim(p_documento_origem),
    trim(p_justificativa)
  )
  returning id into v_movimento_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'REGISTRAR_DEVOLUCAO_CLIENTE',
    'movimentos_estoque',
    v_movimento_id::text,
    null,
    jsonb_build_object(
      'movimento_origem_id',
        p_movimento_origem_id,
      'produto_id', v_produto_id,
      'quantidade', p_quantidade,
      'saldo_anterior', v_saldo_anterior,
      'saldo_posterior', v_saldo_posterior
    ),
    trim(p_justificativa)
  );

  return v_movimento_id;
end;
$$;

-- Retira do estoque um item devolvido ao fornecedor.
create or replace function public.registrar_devolucao_fornecedor(
  p_movimento_origem_id uuid,
  p_quantidade numeric,
  p_documento_origem text,
  p_justificativa text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_produto_id uuid;
  v_local_id uuid;
  v_lote_id uuid;
  v_fornecedor_id uuid;
  v_quantidade_original numeric(14, 3);
  v_quantidade_devolvida numeric(14, 3);
  v_custo_unitario numeric(14, 2);
  v_permite_fracionamento boolean;
  v_saldo_anterior numeric(14, 3);
  v_saldo_posterior numeric(14, 3);
  v_movimento_id uuid;
begin
  v_empresa_id := public.empresa_atual();

  if v_empresa_id is null then
    raise exception 'Usuário sem empresa ativa';
  end if;

  if not (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('operador')
    or public.usuario_tem_papel('comprador')
  ) then
    raise exception 'Usuário sem permissão'
      using errcode = '42501';
  end if;

  if p_quantidade <= 0 then
    raise exception 'Quantidade inválida';
  end if;

  if nullif(trim(p_documento_origem), '') is null then
    raise exception 'Documento de origem obrigatório';
  end if;

  if nullif(trim(p_justificativa), '') is null then
    raise exception 'Justificativa obrigatória';
  end if;

  select
    movimento.produto_id,
    movimento.local_id,
    movimento.lote_id,
    movimento.fornecedor_id,
    movimento.quantidade,
    movimento.custo_unitario,
    unidade.permite_fracionamento
  into
    v_produto_id,
    v_local_id,
    v_lote_id,
    v_fornecedor_id,
    v_quantidade_original,
    v_custo_unitario,
    v_permite_fracionamento
  from public.movimentos_estoque as movimento
  inner join public.produtos as produto
    on produto.id = movimento.produto_id
  inner join public.unidades_medida as unidade
    on unidade.id = produto.unidade_medida_id
  where movimento.id = p_movimento_origem_id
    and movimento.empresa_id = v_empresa_id
    and movimento.tipo = 'entrada'
  for update;

  if not found then
    raise exception 'Movimento de entrada inválido';
  end if;

  if
    v_permite_fracionamento = false
    and p_quantidade <> trunc(p_quantidade)
  then
    raise exception 'A unidade não permite quantidade fracionada';
  end if;

  select coalesce(sum(quantidade), 0)
  into v_quantidade_devolvida
  from public.movimentos_estoque
  where movimento_origem_id =
    p_movimento_origem_id
    and tipo = 'devolucao_fornecedor';

  if
    v_quantidade_devolvida + p_quantidade >
    v_quantidade_original
  then
    raise exception 'Quantidade superior ao saldo devolvível';
  end if;

  select quantidade_atual
  into v_saldo_anterior
  from public.saldos_estoque
  where produto_id = v_produto_id
    and local_id = v_local_id
  for update;

  if not found then
    raise exception 'Saldo do produto não encontrado';
  end if;

  if v_saldo_anterior < p_quantidade then
    raise exception 'Saldo insuficiente para devolução';
  end if;

  if v_lote_id is not null then
    update public.lotes
    set quantidade_disponivel =
      quantidade_disponivel - p_quantidade
    where id = v_lote_id
      and quantidade_disponivel >= p_quantidade;

    if not found then
      raise exception 'Saldo do lote insuficiente para devolução';
    end if;
  end if;

  v_saldo_posterior :=
    v_saldo_anterior - p_quantidade;

  update public.saldos_estoque
  set
    quantidade_atual = v_saldo_posterior,
    atualizado_em = now()
  where produto_id = v_produto_id
    and local_id = v_local_id;

  insert into public.movimentos_estoque (
    empresa_id,
    produto_id,
    local_id,
    lote_id,
    fornecedor_id,
    movimento_origem_id,
    usuario_id,
    tipo,
    quantidade,
    saldo_anterior,
    saldo_posterior,
    custo_unitario,
    documento_origem,
    justificativa
  )
  values (
    v_empresa_id,
    v_produto_id,
    v_local_id,
    v_lote_id,
    v_fornecedor_id,
    p_movimento_origem_id,
    auth.uid(),
    'devolucao_fornecedor',
    p_quantidade,
    v_saldo_anterior,
    v_saldo_posterior,
    v_custo_unitario,
    trim(p_documento_origem),
    trim(p_justificativa)
  )
  returning id into v_movimento_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'REGISTRAR_DEVOLUCAO_FORNECEDOR',
    'movimentos_estoque',
    v_movimento_id::text,
    null,
    jsonb_build_object(
      'movimento_origem_id',
        p_movimento_origem_id,
      'produto_id', v_produto_id,
      'fornecedor_id', v_fornecedor_id,
      'quantidade', p_quantidade,
      'saldo_anterior', v_saldo_anterior,
      'saldo_posterior', v_saldo_posterior
    ),
    trim(p_justificativa)
  );

  return v_movimento_id;
end;
$$;

-- Registra ajustes avulsos autorizados pelo gestor.
create or replace function public.registrar_ajuste_estoque(
  p_produto_id uuid,
  p_local_id uuid,
  p_lote_id uuid,
  p_natureza text,
  p_quantidade numeric,
  p_causa text,
  p_documento_origem text,
  p_justificativa text,
  p_numero_lote text,
  p_validade date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_lote_id uuid;
  v_controla_lote boolean;
  v_controla_validade boolean;
  v_permite_fracionamento boolean;
  v_custo_medio numeric(14, 2);
  v_saldo_anterior numeric(14, 3);
  v_saldo_posterior numeric(14, 3);
  v_movimento_id uuid;
begin
  v_empresa_id := public.empresa_atual();

  if v_empresa_id is null then
    raise exception 'Usuário sem empresa ativa';
  end if;

  if not (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
  ) then
    raise exception 'Ajuste exige perfil gestor'
      using errcode = '42501';
  end if;

  if p_natureza not in ('entrada', 'saida') then
    raise exception 'Natureza do ajuste inválida';
  end if;

  if p_causa not in (
    'erro_lancamento',
    'perda',
    'furto',
    'avaria',
    'validade',
    'falha_cadastro',
    'outro'
  ) then
    raise exception 'Causa do ajuste inválida';
  end if;

  if p_quantidade <= 0 then
    raise exception 'Quantidade inválida';
  end if;

  if nullif(trim(p_documento_origem), '') is null then
    raise exception 'Documento de origem obrigatório';
  end if;

  if nullif(trim(p_justificativa), '') is null then
    raise exception 'Justificativa obrigatória';
  end if;

  select
    produto.controla_lote,
    produto.controla_validade,
    produto.custo_medio,
    unidade.permite_fracionamento
  into
    v_controla_lote,
    v_controla_validade,
    v_custo_medio,
    v_permite_fracionamento
  from public.produtos as produto
  inner join public.unidades_medida as unidade
    on unidade.id = produto.unidade_medida_id
  where produto.id = p_produto_id
    and produto.empresa_id = v_empresa_id
    and produto.ativo = true;

  if not found then
    raise exception 'Produto inválido';
  end if;

  if
    v_permite_fracionamento = false
    and p_quantidade <> trunc(p_quantidade)
  then
    raise exception 'A unidade não permite quantidade fracionada';
  end if;

  if not exists (
    select 1
    from public.locais_estoque
    where id = p_local_id
      and empresa_id = v_empresa_id
      and ativo = true
  ) then
    raise exception 'Local de estoque inválido';
  end if;

  v_lote_id := p_lote_id;

  if v_controla_lote then
    if p_natureza = 'saida' then
      if v_lote_id is null then
        raise exception 'Selecione o lote do ajuste';
      end if;

      perform 1
      from public.lotes
      where id = v_lote_id
        and empresa_id = v_empresa_id
        and produto_id = p_produto_id
        and local_id = p_local_id
        and quantidade_disponivel >= p_quantidade
      for update;

      if not found then
        raise exception 'Saldo do lote insuficiente';
      end if;
    elsif v_lote_id is not null then
      perform 1
      from public.lotes
      where id = v_lote_id
        and empresa_id = v_empresa_id
        and produto_id = p_produto_id
        and local_id = p_local_id
      for update;

      if not found then
        raise exception 'Lote inválido';
      end if;
    else
      if nullif(trim(p_numero_lote), '') is null then
        raise exception 'Informe o número do lote';
      end if;

      if v_controla_validade and p_validade is null then
        raise exception 'Informe a validade do lote';
      end if;

      if
        p_validade is not null
        and p_validade < current_date
      then
        raise exception 'Não é permitido incluir lote vencido';
      end if;

      insert into public.lotes (
        empresa_id,
        produto_id,
        local_id,
        numero_lote,
        validade,
        quantidade_disponivel
      )
      values (
        v_empresa_id,
        p_produto_id,
        p_local_id,
        upper(trim(p_numero_lote)),
        p_validade,
        0
      )
      on conflict do nothing
      returning id into v_lote_id;

      if v_lote_id is null then
        select id
        into v_lote_id
        from public.lotes
        where produto_id = p_produto_id
          and local_id = p_local_id
          and lower(numero_lote) =
            lower(trim(p_numero_lote))
        for update;
      end if;
    end if;
  else
    v_lote_id := null;
  end if;

  insert into public.saldos_estoque (
    produto_id,
    local_id,
    empresa_id,
    quantidade_atual,
    quantidade_reservada
  )
  values (
    p_produto_id,
    p_local_id,
    v_empresa_id,
    0,
    0
  )
  on conflict (produto_id, local_id)
  do nothing;

  select quantidade_atual
  into v_saldo_anterior
  from public.saldos_estoque
  where produto_id = p_produto_id
    and local_id = p_local_id
  for update;

  if
    p_natureza = 'saida'
    and v_saldo_anterior < p_quantidade
  then
    raise exception 'Saldo insuficiente';
  end if;

  v_saldo_posterior := case
    when p_natureza = 'entrada'
      then v_saldo_anterior + p_quantidade
    else v_saldo_anterior - p_quantidade
  end;

  update public.saldos_estoque
  set
    quantidade_atual = v_saldo_posterior,
    atualizado_em = now()
  where produto_id = p_produto_id
    and local_id = p_local_id;

  if v_controla_lote then
    update public.lotes
    set quantidade_disponivel = case
      when p_natureza = 'entrada'
        then quantidade_disponivel + p_quantidade
      else quantidade_disponivel - p_quantidade
    end
    where id = v_lote_id;
  end if;

  insert into public.movimentos_estoque (
    empresa_id,
    produto_id,
    local_id,
    lote_id,
    usuario_id,
    tipo,
    quantidade,
    saldo_anterior,
    saldo_posterior,
    custo_unitario,
    documento_origem,
    justificativa
  )
  values (
    v_empresa_id,
    p_produto_id,
    p_local_id,
    v_lote_id,
    auth.uid(),
    case
      when p_natureza = 'entrada'
        then 'ajuste_entrada'
          ::public.tipo_movimento_estoque
      else 'ajuste_saida'
        ::public.tipo_movimento_estoque
    end,
    p_quantidade,
    v_saldo_anterior,
    v_saldo_posterior,
    v_custo_medio,
    trim(p_documento_origem),
    trim(p_justificativa)
  )
  returning id into v_movimento_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'REGISTRAR_AJUSTE_ESTOQUE',
    'movimentos_estoque',
    v_movimento_id::text,
    null,
    jsonb_build_object(
      'produto_id', p_produto_id,
      'local_id', p_local_id,
      'lote_id', v_lote_id,
      'natureza', p_natureza,
      'causa', p_causa,
      'quantidade', p_quantidade,
      'saldo_anterior', v_saldo_anterior,
      'saldo_posterior', v_saldo_posterior
    ),
    trim(p_justificativa)
  );

  return v_movimento_id;
end;
$$;

-- Ajustes manuais também respeitam o bloqueio da contagem.
create or replace function public.bloquear_movimento_em_inventario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.tipo in (
      'entrada',
      'saida',
      'devolucao_cliente',
      'devolucao_fornecedor',
      'ajuste_entrada',
      'ajuste_saida'
    )
    and coalesce(
      current_setting(
        'app.reconciliando_inventario',
        true
      ),
      'false'
    ) <> 'true'
    and exists (
    select 1
    from public.inventario_itens as item
    inner join public.inventarios as inventario
      on inventario.id = item.inventario_id
    where item.empresa_id = new.empresa_id
      and item.produto_id = new.produto_id
      and inventario.local_id = new.local_id
      and inventario.status in (
        'em_contagem',
        'aguardando_reconciliacao'
      )
    )
  then
    raise exception 'Produto bloqueado por inventário em andamento';
  end if;

  return new;
end;
$$;

revoke all
on function public.registrar_devolucao_cliente(
  uuid,
  numeric,
  text,
  text
)
from public;

revoke all
on function public.registrar_devolucao_fornecedor(
  uuid,
  numeric,
  text,
  text
)
from public;

revoke all
on function public.registrar_ajuste_estoque(
  uuid,
  uuid,
  uuid,
  text,
  numeric,
  text,
  text,
  text,
  text,
  date
)
from public;

grant execute
on function public.registrar_devolucao_cliente(
  uuid,
  numeric,
  text,
  text
)
to authenticated;

grant execute
on function public.registrar_devolucao_fornecedor(
  uuid,
  numeric,
  text,
  text
)
to authenticated;

grant execute
on function public.registrar_ajuste_estoque(
  uuid,
  uuid,
  uuid,
  text,
  numeric,
  text,
  text,
  text,
  text,
  date
)
to authenticated;
