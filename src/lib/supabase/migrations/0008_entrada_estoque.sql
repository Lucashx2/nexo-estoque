alter table public.produtos
add column custo_medio numeric(14, 2)
not null default 0;

alter table public.produtos
add constraint produtos_custo_medio_valido
check (
  custo_medio >= 0
);

alter table public.movimentos_estoque
add column fornecedor_id uuid;

alter table public.movimentos_estoque
add constraint movimentos_fornecedor_empresa_fk
foreign key (
  fornecedor_id,
  empresa_id
)
references public.fornecedores (
  id,
  empresa_id
)
on delete restrict;

create index movimentos_fornecedor_idx
on public.movimentos_estoque (
  fornecedor_id
);

create or replace function public.registrar_entrada_estoque(
  p_produto_id uuid,
  p_local_id uuid,
  p_fornecedor_id uuid,
  p_quantidade numeric,
  p_custo_unitario numeric,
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
  v_movimento_id uuid;
  v_lote_id uuid;
  v_saldo_anterior numeric(14, 3);
  v_saldo_posterior numeric(14, 3);
  v_custo_medio_anterior numeric(14, 2);
  v_custo_medio_novo numeric(14, 2);
  v_controla_lote boolean;
  v_controla_validade boolean;
  v_permite_fracionamento boolean;
  v_numero_lote text;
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
    produto.controla_validade,
    produto.custo_medio,
    unidade.permite_fracionamento
  into
    v_controla_lote,
    v_controla_validade,
    v_custo_medio_anterior,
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

  if not exists (
    select 1
    from public.fornecedores
    where id = p_fornecedor_id
      and empresa_id = v_empresa_id
      and ativo = true
  ) then
    raise exception 'Fornecedor inválido';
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

  if p_custo_unitario < 0 then
    raise exception 'Custo unitário inválido';
  end if;

  if nullif(trim(p_documento_origem), '') is null then
    raise exception 'Documento de origem obrigatório';
  end if;

  if nullif(trim(p_justificativa), '') is null then
    raise exception 'Justificativa obrigatória';
  end if;

  if v_controla_lote then
    v_numero_lote :=
      nullif(upper(trim(p_numero_lote)), '');

    if v_numero_lote is null then
      raise exception 'Número do lote obrigatório';
    end if;

    if
      v_controla_validade
      and p_validade is null
    then
      raise exception 'Validade obrigatória';
    end if;

    if
      p_validade is not null
      and p_validade < current_date
    then
      raise exception 'Não é permitido receber lote vencido';
    end if;
  else
    v_numero_lote := null;
    p_validade := null;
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
  on conflict (
    produto_id,
    local_id
  )
  do nothing;

  select quantidade_atual
  into v_saldo_anterior
  from public.saldos_estoque
  where produto_id = p_produto_id
    and local_id = p_local_id
  for update;

  v_saldo_posterior :=
    v_saldo_anterior + p_quantidade;

  update public.saldos_estoque
  set
    quantidade_atual = v_saldo_posterior,
    atualizado_em = now()
  where produto_id = p_produto_id
    and local_id = p_local_id;

  if v_saldo_anterior > 0 then
    v_custo_medio_novo := round(
      (
        (
          v_custo_medio_anterior *
          v_saldo_anterior
        ) +
        (
          p_custo_unitario *
          p_quantidade
        )
      ) /
      v_saldo_posterior,
      2
    );
  else
    v_custo_medio_novo :=
      round(p_custo_unitario, 2);
  end if;

  update public.produtos
  set custo_medio = v_custo_medio_novo
  where id = p_produto_id;

  if v_controla_lote then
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
      v_numero_lote,
      p_validade,
      p_quantidade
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
          lower(v_numero_lote)
      for update;

      update public.lotes
      set
        quantidade_disponivel =
          quantidade_disponivel +
          p_quantidade,
        validade = coalesce(
          p_validade,
          validade
        ),
        atualizado_em = now()
      where id = v_lote_id;
    end if;
  end if;

  insert into public.movimentos_estoque (
    empresa_id,
    produto_id,
    local_id,
    lote_id,
    fornecedor_id,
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
    p_fornecedor_id,
    auth.uid(),
    'entrada',
    p_quantidade,
    v_saldo_anterior,
    v_saldo_posterior,
    p_custo_unitario,
    trim(p_documento_origem),
    trim(p_justificativa)
  )
  returning id into v_movimento_id;

  update public.produtos_fornecedores
  set custo_atual = p_custo_unitario
  where produto_id = p_produto_id
    and fornecedor_id = p_fornecedor_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'REGISTRAR_ENTRADA',
    'movimentos_estoque',
    v_movimento_id::text,
    null,
    jsonb_build_object(
      'produto_id', p_produto_id,
      'local_id', p_local_id,
      'fornecedor_id', p_fornecedor_id,
      'lote_id', v_lote_id,
      'quantidade', p_quantidade,
      'custo_unitario', p_custo_unitario,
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
on function public.registrar_entrada_estoque(
  uuid,
  uuid,
  uuid,
  numeric,
  numeric,
  text,
  text,
  text,
  date
)
from public;

grant execute
on function public.registrar_entrada_estoque(
  uuid,
  uuid,
  uuid,
  numeric,
  numeric,
  text,
  text,
  text,
  date
)
to authenticated;