create or replace function public.registrar_saida_estoque(
  p_produto_id uuid,
  p_local_id uuid,
  p_lote_id uuid,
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
  v_movimento_id uuid;
  v_saldo_anterior numeric(14, 3);
  v_saldo_posterior numeric(14, 3);
  v_quantidade_lote numeric(14, 3);
  v_validade_lote date;
  v_controla_lote boolean;
  v_permite_fracionamento boolean;
  v_custo_medio numeric(14, 2);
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

  select
    produto.controla_lote,
    produto.custo_medio,
    unidade.permite_fracionamento
  into
    v_controla_lote,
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

  if not exists (
    select 1
    from public.locais_estoque
    where id = p_local_id
      and empresa_id = v_empresa_id
      and ativo = true
  ) then
    raise exception 'Local de estoque inválido';
  end if;

  if p_quantidade <= 0 then
    raise exception 'Quantidade inválida';
  end if;

  if
    v_permite_fracionamento = false
    and p_quantidade <> trunc(p_quantidade)
  then
    raise exception 'A unidade não permite quantidade fracionada';
  end if;

  if nullif(trim(p_documento_origem), '') is null then
    raise exception 'Documento de origem obrigatório';
  end if;

  if nullif(trim(p_justificativa), '') is null then
    raise exception 'Justificativa obrigatória';
  end if;

  select quantidade_atual
  into v_saldo_anterior
  from public.saldos_estoque
  where produto_id = p_produto_id
    and local_id = p_local_id
    and empresa_id = v_empresa_id
  for update;

  if not found then
    raise exception 'Produto sem saldo no local selecionado';
  end if;

  if v_saldo_anterior < p_quantidade then
    raise exception 'Saldo insuficiente';
  end if;

  if v_controla_lote then
    if p_lote_id is null then
      raise exception 'Lote obrigatório';
    end if;

    select
      quantidade_disponivel,
      validade
    into
      v_quantidade_lote,
      v_validade_lote
    from public.lotes
    where id = p_lote_id
      and empresa_id = v_empresa_id
      and produto_id = p_produto_id
      and local_id = p_local_id
    for update;

    if not found then
      raise exception 'Lote inválido';
    end if;

    if v_quantidade_lote < p_quantidade then
      raise exception 'Quantidade insuficiente no lote';
    end if;

    if
      v_validade_lote is not null
      and v_validade_lote < current_date
    then
      raise exception 'Não é permitida saída de lote vencido';
    end if;

    update public.lotes
    set
      quantidade_disponivel =
        quantidade_disponivel -
        p_quantidade,
      atualizado_em = now()
    where id = p_lote_id;
  else
    p_lote_id := null;
  end if;

  v_saldo_posterior :=
    v_saldo_anterior - p_quantidade;

  update public.saldos_estoque
  set
    quantidade_atual = v_saldo_posterior,
    atualizado_em = now()
  where produto_id = p_produto_id
    and local_id = p_local_id;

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
    p_lote_id,
    auth.uid(),
    'saida',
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
    'REGISTRAR_SAIDA',
    'movimentos_estoque',
    v_movimento_id::text,
    null,
    jsonb_build_object(
      'produto_id', p_produto_id,
      'local_id', p_local_id,
      'lote_id', p_lote_id,
      'quantidade', p_quantidade,
      'custo_unitario', v_custo_medio,
      'saldo_anterior', v_saldo_anterior,
      'saldo_posterior', v_saldo_posterior,
      'documento_origem',
        trim(p_documento_origem)
    ),
    trim(p_justificativa)
  );

  return v_movimento_id;
end;
$$;

revoke all
on function public.registrar_saida_estoque(
  uuid,
  uuid,
  uuid,
  numeric,
  text,
  text
)
from public;

grant execute
on function public.registrar_saida_estoque(
  uuid,
  uuid,
  uuid,
  numeric,
  text,
  text
)
to authenticated;