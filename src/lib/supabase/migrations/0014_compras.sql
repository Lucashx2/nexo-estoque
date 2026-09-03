create type public.status_pedido_compra as enum (
  'rascunho',
  'em_revisao',
  'aprovado',
  'rejeitado',
  'enviado',
  'parcialmente_recebido',
  'recebido',
  'cancelado',
  'encerrado'
);

create sequence public.pedidos_compra_numero_seq;

create table public.pedidos_compra (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null
    references public.empresas(id) on delete restrict,
  fornecedor_id uuid not null,
  numero text not null,
  status public.status_pedido_compra
    not null default 'rascunho',
  previsao_entrega date,
  condicoes_compra text,
  observacao text,
  valor_total numeric(14, 2) not null default 0,
  criado_por uuid not null
    references public.usuarios(id) on delete restrict,
  aprovado_por uuid
    references public.usuarios(id) on delete restrict,
  aprovado_em timestamptz,
  enviado_em timestamptz,
  primeiro_recebimento_em timestamptz,
  recebido_em timestamptz,
  encerrado_em timestamptz,
  cancelado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint pedidos_valor_valido
    check (valor_total >= 0),

  constraint pedidos_numero_empresa_unico
    unique (empresa_id, numero),

  constraint pedidos_id_empresa_unico
    unique (id, empresa_id),

  constraint pedidos_fornecedor_empresa_fk
    foreign key (fornecedor_id, empresa_id)
    references public.fornecedores (id, empresa_id)
    on delete restrict
);

create table public.pedidos_compra_itens (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null,
  empresa_id uuid not null,
  produto_id uuid not null,
  quantidade numeric(14, 3) not null,
  quantidade_recebida numeric(14, 3) not null default 0,
  custo_unitario numeric(14, 2) not null,
  subtotal numeric(14, 2) generated always as (
    round(quantidade * custo_unitario, 2)
  ) stored,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint pedidos_itens_quantidade_valida
    check (quantidade > 0),

  constraint pedidos_itens_recebimento_valido
    check (
      quantidade_recebida >= 0
      and quantidade_recebida <= quantidade
    ),

  constraint pedidos_itens_custo_valido
    check (custo_unitario >= 0),

  constraint pedidos_itens_produto_unico
    unique (pedido_id, produto_id),

  constraint pedidos_itens_pedido_empresa_fk
    foreign key (pedido_id, empresa_id)
    references public.pedidos_compra (id, empresa_id)
    on delete cascade,

  constraint pedidos_itens_produto_empresa_fk
    foreign key (produto_id, empresa_id)
    references public.produtos (id, empresa_id)
    on delete restrict
);

create index pedidos_compra_empresa_status_idx
on public.pedidos_compra (empresa_id, status);

create index pedidos_compra_fornecedor_idx
on public.pedidos_compra (fornecedor_id);

create index pedidos_compra_itens_produto_idx
on public.pedidos_compra_itens (produto_id);

create trigger pedidos_compra_atualizar_data
before update on public.pedidos_compra
for each row
execute function public.atualizar_data_modificacao();

create trigger pedidos_compra_itens_atualizar_data
before update on public.pedidos_compra_itens
for each row
execute function public.atualizar_data_modificacao();

alter table public.pedidos_compra enable row level security;
alter table public.pedidos_compra_itens enable row level security;

revoke all on public.pedidos_compra from anon;
revoke all on public.pedidos_compra_itens from anon;
revoke all on public.pedidos_compra from authenticated;
revoke all on public.pedidos_compra_itens from authenticated;
grant select on public.pedidos_compra to authenticated;
grant select on public.pedidos_compra_itens to authenticated;

create policy "consultar pedidos da empresa"
on public.pedidos_compra
for select
to authenticated
using (empresa_id = public.empresa_atual());

create policy "consultar itens dos pedidos da empresa"
on public.pedidos_compra_itens
for select
to authenticated
using (empresa_id = public.empresa_atual());

-- Atualiza o valor total após mudanças nos itens.
create or replace function public.atualizar_total_pedido_compra()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido_id uuid;
begin
  v_pedido_id := coalesce(new.pedido_id, old.pedido_id);

  update public.pedidos_compra
  set valor_total = coalesce((
    select sum(subtotal)
    from public.pedidos_compra_itens
    where pedido_id = v_pedido_id
  ), 0)
  where id = v_pedido_id;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

create trigger pedidos_compra_atualizar_total
after insert or update or delete
on public.pedidos_compra_itens
for each row
execute function public.atualizar_total_pedido_compra();

-- Cria o pedido e valida os itens do fornecedor.
create or replace function public.criar_pedido_compra(
  p_fornecedor_id uuid,
  p_previsao_entrega date,
  p_condicoes_compra text,
  p_observacao text,
  p_itens jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_pedido_id uuid;
  v_numero text;
  v_item jsonb;
  v_produto_id uuid;
  v_quantidade numeric(14, 3);
  v_custo_unitario numeric(14, 2);
  v_lote_minimo numeric(14, 3);
  v_permite_fracionamento boolean;
begin
  v_empresa_id := public.empresa_atual();

  if v_empresa_id is null then
    raise exception 'Usuário sem empresa ativa';
  end if;

  if not (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('comprador')
  ) then
    raise exception 'Usuário sem permissão'
      using errcode = '42501';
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

  if
    p_itens is null
    or jsonb_typeof(p_itens) <> 'array'
    or jsonb_array_length(p_itens) = 0
  then
    raise exception 'O pedido deve possuir itens';
  end if;

  v_numero :=
    'PC-' || to_char(current_date, 'YYYY') || '-' ||
    lpad(
      nextval('public.pedidos_compra_numero_seq')::text,
      6,
      '0'
    );

  insert into public.pedidos_compra (
    empresa_id,
    fornecedor_id,
    numero,
    previsao_entrega,
    condicoes_compra,
    observacao,
    criado_por
  )
  values (
    v_empresa_id,
    p_fornecedor_id,
    v_numero,
    p_previsao_entrega,
    nullif(trim(p_condicoes_compra), ''),
    nullif(trim(p_observacao), ''),
    auth.uid()
  )
  returning id into v_pedido_id;

  for v_item in
    select value
    from jsonb_array_elements(p_itens)
  loop
    v_produto_id := (v_item ->> 'produto_id')::uuid;
    v_quantidade := (v_item ->> 'quantidade')::numeric;
    v_custo_unitario :=
      (v_item ->> 'custo_unitario')::numeric;

    select
      vinculo.lote_minimo,
      unidade.permite_fracionamento
    into
      v_lote_minimo,
      v_permite_fracionamento
    from public.produtos_fornecedores as vinculo
    inner join public.produtos as produto
      on produto.id = vinculo.produto_id
    inner join public.unidades_medida as unidade
      on unidade.id = produto.unidade_medida_id
    where vinculo.produto_id = v_produto_id
      and vinculo.fornecedor_id = p_fornecedor_id
      and vinculo.empresa_id = v_empresa_id
      and produto.ativo = true;

    if not found then
      raise exception 'Produto não vinculado ao fornecedor';
    end if;

    if v_quantidade < v_lote_minimo then
      raise exception 'Quantidade inferior ao lote mínimo';
    end if;

    if
      v_permite_fracionamento = false
      and v_quantidade <> trunc(v_quantidade)
    then
      raise exception 'A unidade não permite quantidade fracionada';
    end if;

    if v_custo_unitario < 0 then
      raise exception 'Custo unitário inválido';
    end if;

    insert into public.pedidos_compra_itens (
      pedido_id,
      empresa_id,
      produto_id,
      quantidade,
      custo_unitario
    )
    values (
      v_pedido_id,
      v_empresa_id,
      v_produto_id,
      v_quantidade,
      v_custo_unitario
    );
  end loop;

  perform public.registrar_auditoria(
    v_empresa_id,
    'CRIAR_PEDIDO_COMPRA',
    'pedidos_compra',
    v_pedido_id::text,
    null,
    jsonb_build_object(
      'numero', v_numero,
      'fornecedor_id', p_fornecedor_id,
      'itens', p_itens
    ),
    nullif(trim(p_observacao), '')
  );

  return v_pedido_id;
end;
$$;

-- Controla o fluxo de aprovação e envio do pedido.
create or replace function public.alterar_status_pedido_compra(
  p_pedido_id uuid,
  p_novo_status public.status_pedido_compra,
  p_observacao text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_status_anterior public.status_pedido_compra;
  v_transicao_valida boolean := false;
begin
  v_empresa_id := public.empresa_atual();

  if not (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('comprador')
  ) then
    raise exception 'Usuário sem permissão'
      using errcode = '42501';
  end if;

  select status
  into v_status_anterior
  from public.pedidos_compra
  where id = p_pedido_id
    and empresa_id = v_empresa_id
  for update;

  if not found then
    raise exception 'Pedido inválido';
  end if;

  v_transicao_valida := case
    when v_status_anterior = 'rascunho'
      then p_novo_status in ('em_revisao', 'cancelado')
    when v_status_anterior = 'em_revisao'
      then p_novo_status in (
        'aprovado',
        'rejeitado',
        'cancelado'
      )
    when v_status_anterior = 'rejeitado'
      then p_novo_status in ('rascunho', 'cancelado')
    when v_status_anterior = 'aprovado'
      then p_novo_status in ('enviado', 'cancelado')
    when v_status_anterior = 'enviado'
      then p_novo_status = 'cancelado'
    when v_status_anterior = 'recebido'
      then p_novo_status = 'encerrado'
    when v_status_anterior = 'parcialmente_recebido'
      then p_novo_status = 'encerrado'
    else false
  end;

  if not v_transicao_valida then
    raise exception 'Transição de status inválida';
  end if;

  if p_novo_status in ('aprovado', 'rejeitado') and not (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
  ) then
    raise exception 'Aprovação exige perfil gestor'
      using errcode = '42501';
  end if;

  if
    (
      p_novo_status in ('rejeitado', 'cancelado')
      or (
        v_status_anterior = 'parcialmente_recebido'
        and p_novo_status = 'encerrado'
      )
    )
    and nullif(trim(p_observacao), '') is null
  then
    raise exception 'Informe o motivo da decisão';
  end if;

  update public.pedidos_compra
  set
    status = p_novo_status,
    aprovado_por = case
      when p_novo_status = 'aprovado' then auth.uid()
      else aprovado_por
    end,
    aprovado_em = case
      when p_novo_status = 'aprovado' then now()
      else aprovado_em
    end,
    enviado_em = case
      when p_novo_status = 'enviado' then now()
      else enviado_em
    end,
    encerrado_em = case
      when p_novo_status = 'encerrado' then now()
      else encerrado_em
    end,
    cancelado_em = case
      when p_novo_status = 'cancelado' then now()
      else cancelado_em
    end,
    observacao = case
      when nullif(trim(p_observacao), '') is not null
        then concat_ws(
          E'\n',
          nullif(trim(observacao), ''),
          trim(p_observacao)
        )
      else observacao
    end
  where id = p_pedido_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'ALTERAR_STATUS_PEDIDO_COMPRA',
    'pedidos_compra',
    p_pedido_id::text,
    jsonb_build_object('status', v_status_anterior),
    jsonb_build_object('status', p_novo_status),
    nullif(trim(p_observacao), '')
  );
end;
$$;

-- Recebe um item e gera a entrada de estoque correspondente.
create or replace function public.receber_item_pedido_compra(
  p_item_id uuid,
  p_local_id uuid,
  p_quantidade numeric,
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
  v_pedido_id uuid;
  v_produto_id uuid;
  v_fornecedor_id uuid;
  v_numero text;
  v_status public.status_pedido_compra;
  v_quantidade_pedida numeric(14, 3);
  v_quantidade_recebida numeric(14, 3);
  v_custo_unitario numeric(14, 2);
  v_movimento_id uuid;
  v_pendente integer;
begin
  v_empresa_id := public.empresa_atual();

  select
    item.pedido_id,
    item.produto_id,
    item.quantidade,
    item.quantidade_recebida,
    item.custo_unitario,
    pedido.fornecedor_id,
    pedido.numero,
    pedido.status
  into
    v_pedido_id,
    v_produto_id,
    v_quantidade_pedida,
    v_quantidade_recebida,
    v_custo_unitario,
    v_fornecedor_id,
    v_numero,
    v_status
  from public.pedidos_compra_itens as item
  inner join public.pedidos_compra as pedido
    on pedido.id = item.pedido_id
  where item.id = p_item_id
    and item.empresa_id = v_empresa_id
  for update;

  if not found then
    raise exception 'Item do pedido inválido';
  end if;

  if v_status not in ('enviado', 'parcialmente_recebido') then
    raise exception 'Pedido não está disponível para recebimento';
  end if;

  if
    p_quantidade <= 0
    or v_quantidade_recebida + p_quantidade >
      v_quantidade_pedida
  then
    raise exception 'Quantidade de recebimento inválida';
  end if;

  if nullif(trim(p_documento_origem), '') is null then
    raise exception 'Informe o documento de origem';
  end if;

  if nullif(trim(p_justificativa), '') is null then
    raise exception 'Informe a justificativa do recebimento';
  end if;

  v_movimento_id := public.registrar_entrada_estoque(
    v_produto_id,
    p_local_id,
    v_fornecedor_id,
    p_quantidade,
    v_custo_unitario,
    trim(p_documento_origem) || ' · ' || v_numero,
    trim(p_justificativa),
    p_numero_lote,
    p_validade
  );

  update public.pedidos_compra_itens
  set quantidade_recebida =
    quantidade_recebida + p_quantidade
  where id = p_item_id;

  select count(*)
  into v_pendente
  from public.pedidos_compra_itens
  where pedido_id = v_pedido_id
    and quantidade_recebida < quantidade;

  update public.pedidos_compra
  set
    status = case
      when v_pendente = 0 then 'recebido'
        ::public.status_pedido_compra
      else 'parcialmente_recebido'
        ::public.status_pedido_compra
    end,
    primeiro_recebimento_em = coalesce(
      primeiro_recebimento_em,
      now()
    ),
    recebido_em = case
      when v_pendente = 0 then now()
      else recebido_em
    end
  where id = v_pedido_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'RECEBER_ITEM_PEDIDO_COMPRA',
    'pedidos_compra_itens',
    p_item_id::text,
    jsonb_build_object(
      'quantidade_recebida', v_quantidade_recebida
    ),
    jsonb_build_object(
      'quantidade_recebida',
        v_quantidade_recebida + p_quantidade,
      'movimento_id', v_movimento_id
    ),
    trim(p_justificativa)
  );

  return v_movimento_id;
end;
$$;

-- Consolida saldo, pedidos abertos e sugestão de compra.
create view public.visao_sugestoes_compra
with (security_invoker = true)
as
select
  produto.empresa_id,
  produto.id as produto_id,
  produto.sku,
  produto.descricao,
  produto.classe_abc,
  unidade.sigla as unidade_sigla,
  parametro.previsao_demanda_mensal,
  parametro.estoque_seguranca,
  parametro.ponto_reposicao,
  parametro.lote_economico,
  vinculo.fornecedor_id,
  fornecedor.razao_social as fornecedor_razao_social,
  fornecedor.nome_fantasia as fornecedor_nome_fantasia,
  coalesce(vinculo.custo_atual, produto.custo_medio) as custo_unitario,
  vinculo.lote_minimo,
  coalesce(
    vinculo.lead_time_dias,
    fornecedor.lead_time_padrao,
    0
  ) as lead_time_dias,
  coalesce(saldo.quantidade_disponivel, 0) as saldo_disponivel,
  coalesce(pedido.quantidade_aberta, 0) as quantidade_em_pedidos,
  case
    when
      coalesce(saldo.quantidade_disponivel, 0) +
      coalesce(pedido.quantidade_aberta, 0) <=
      parametro.ponto_reposicao
    then ceil(
      greatest(
        parametro.lote_economico,
        parametro.ponto_reposicao -
          coalesce(saldo.quantidade_disponivel, 0) -
          coalesce(pedido.quantidade_aberta, 0),
        vinculo.lote_minimo
      ) / vinculo.lote_minimo
    ) * vinculo.lote_minimo
    else 0
  end as quantidade_sugerida
from public.produtos as produto
inner join public.unidades_medida as unidade
  on unidade.id = produto.unidade_medida_id
inner join public.parametros_estoque as parametro
  on parametro.produto_id = produto.id
inner join public.produtos_fornecedores as vinculo
  on vinculo.produto_id = produto.id
  and vinculo.fornecedor_padrao = true
inner join public.fornecedores as fornecedor
  on fornecedor.id = vinculo.fornecedor_id
left join (
  select
    produto_id,
    sum(quantidade_atual - quantidade_reservada)
      as quantidade_disponivel
  from public.saldos_estoque
  group by produto_id
) as saldo
  on saldo.produto_id = produto.id
left join (
  select
    item.produto_id,
    sum(item.quantidade - item.quantidade_recebida)
      as quantidade_aberta
  from public.pedidos_compra_itens as item
  inner join public.pedidos_compra as pedido_compra
    on pedido_compra.id = item.pedido_id
  where pedido_compra.status in (
    'aprovado',
    'enviado',
    'parcialmente_recebido'
  )
  group by item.produto_id
) as pedido
  on pedido.produto_id = produto.id
where produto.ativo = true
  and fornecedor.ativo = true;

revoke all on public.visao_sugestoes_compra from anon;
revoke all on public.visao_sugestoes_compra from authenticated;
grant select on public.visao_sugestoes_compra to authenticated;

revoke all
on function public.criar_pedido_compra(
  uuid,
  date,
  text,
  text,
  jsonb
)
from public;

revoke all
on function public.alterar_status_pedido_compra(
  uuid,
  public.status_pedido_compra,
  text
)
from public;

revoke all
on function public.receber_item_pedido_compra(
  uuid,
  uuid,
  numeric,
  text,
  text,
  text,
  date
)
from public;

grant execute
on function public.criar_pedido_compra(
  uuid,
  date,
  text,
  text,
  jsonb
)
to authenticated;

grant execute
on function public.alterar_status_pedido_compra(
  uuid,
  public.status_pedido_compra,
  text
)
to authenticated;

grant execute
on function public.receber_item_pedido_compra(
  uuid,
  uuid,
  numeric,
  text,
  text,
  text,
  date
)
to authenticated;
