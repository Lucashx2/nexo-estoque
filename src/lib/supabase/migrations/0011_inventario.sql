-- Parâmetros usados nas aprovações de inventário.
alter table public.empresas
add column limite_aprovacao_inventario numeric(14, 2)
not null default 100;

alter table public.empresas
add constraint empresas_limite_inventario_valido
check (limite_aprovacao_inventario >= 0);

alter table public.produtos
add column classe_abc char(1);

alter table public.produtos
add column ultima_classificacao_abc_em timestamptz;

alter table public.produtos
add constraint produtos_classe_abc_valida
check (
  classe_abc is null
  or classe_abc in ('A', 'B', 'C')
);

create type public.tipo_inventario as enum (
  'ciclico',
  'geral',
  'extraordinario'
);

create type public.status_inventario as enum (
  'em_contagem',
  'aguardando_reconciliacao',
  'concluido',
  'cancelado'
);

create type public.status_item_inventario as enum (
  'pendente',
  'contado',
  'reconciliado'
);

create table public.inventarios (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null,
  local_id uuid not null,
  titulo text not null,
  tipo public.tipo_inventario not null,
  status public.status_inventario
    not null default 'em_contagem',
  agendada_para date,
  observacao text,
  criado_por uuid not null
    references public.usuarios(id) on delete restrict,
  finalizado_por uuid
    references public.usuarios(id) on delete restrict,
  iniciado_em timestamptz not null default now(),
  contagem_finalizada_em timestamptz,
  concluido_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint inventarios_titulo_valido
    check (
      char_length(trim(titulo))
      between 3 and 150
    ),

  constraint inventarios_id_empresa_unico
    unique (id, empresa_id),

  constraint inventarios_local_empresa_fk
    foreign key (local_id, empresa_id)
    references public.locais_estoque(id, empresa_id)
    on delete restrict
);

create table public.inventario_itens (
  id uuid primary key default gen_random_uuid(),
  inventario_id uuid not null,
  empresa_id uuid not null,
  produto_id uuid not null,
  lote_id uuid,
  classe_abc_snapshot char(1),
  saldo_sistema numeric(14, 3) not null,
  custo_medio_snapshot numeric(14, 2)
    not null default 0,
  quantidade_contada numeric(14, 3),
  divergencia numeric(14, 3)
    generated always as (
      case
        when quantidade_contada is null
          then null
        else quantidade_contada - saldo_sistema
      end
    ) stored,
  percentual_divergencia numeric(10, 2)
    generated always as (
      case
        when quantidade_contada is null
          then null
        when saldo_sistema = 0
          then case
            when quantidade_contada = 0 then 0
            else 100
          end
        else round(
          abs(
            quantidade_contada - saldo_sistema
          ) / abs(saldo_sistema) * 100,
          2
        )
      end
    ) stored,
  valor_divergencia numeric(14, 2)
    generated always as (
      case
        when quantidade_contada is null
          then null
        else round(
          abs(
            quantidade_contada - saldo_sistema
          ) * custo_medio_snapshot,
          2
        )
      end
    ) stored,
  status public.status_item_inventario
    not null default 'pendente',
  exige_aprovacao boolean not null default false,
  causa_divergencia text,
  observacao_reconciliacao text,
  contado_por uuid
    references public.usuarios(id) on delete restrict,
  contado_em timestamptz,
  reconciliado_por uuid
    references public.usuarios(id) on delete restrict,
  reconciliado_em timestamptz,
  movimento_ajuste_id uuid
    references public.movimentos_estoque(id)
    on delete restrict,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint inventario_itens_saldo_valido
    check (saldo_sistema >= 0),

  constraint inventario_itens_contagem_valida
    check (
      quantidade_contada is null
      or quantidade_contada >= 0
    ),

  constraint inventario_itens_classe_valida
    check (
      classe_abc_snapshot is null
      or classe_abc_snapshot in ('A', 'B', 'C')
    ),

  constraint inventario_itens_causa_valida
    check (
      causa_divergencia is null
      or causa_divergencia in (
        'erro_lancamento',
        'perda',
        'furto',
        'avaria',
        'validade',
        'falha_cadastro',
        'outro'
      )
    ),

  constraint inventario_itens_inventario_empresa_fk
    foreign key (inventario_id, empresa_id)
    references public.inventarios(id, empresa_id)
    on delete cascade,

  constraint inventario_itens_produto_empresa_fk
    foreign key (produto_id, empresa_id)
    references public.produtos(id, empresa_id)
    on delete restrict,

  constraint inventario_itens_lote_empresa_fk
    foreign key (lote_id, empresa_id)
    references public.lotes(id, empresa_id)
    on delete restrict
);

create unique index inventario_itens_unico
on public.inventario_itens (
  inventario_id,
  produto_id,
  coalesce(
    lote_id,
    '00000000-0000-0000-0000-000000000000'::uuid
  )
);

create index inventarios_empresa_data_idx
on public.inventarios (
  empresa_id,
  criado_em desc
);

create index inventarios_status_idx
on public.inventarios (
  empresa_id,
  status
);

create index inventario_itens_inventario_idx
on public.inventario_itens (inventario_id);

create index inventario_itens_produto_idx
on public.inventario_itens (produto_id);

create trigger inventarios_atualizar_data
before update on public.inventarios
for each row
execute function public.atualizar_data_modificacao();

create trigger inventario_itens_atualizar_data
before update on public.inventario_itens
for each row
execute function public.atualizar_data_modificacao();

alter table public.inventarios
enable row level security;

alter table public.inventario_itens
enable row level security;

revoke all
on public.inventarios
from anon, authenticated;

revoke all
on public.inventario_itens
from anon, authenticated;

grant select
on public.inventarios
to authenticated;

grant select
on public.inventario_itens
to authenticated;

create policy "consultar inventarios da empresa"
on public.inventarios
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);

create policy "consultar itens de inventario"
on public.inventario_itens
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);

-- Abre uma contagem e registra o saldo de referência.
create or replace function public.criar_inventario(
  p_titulo text,
  p_local_id uuid,
  p_tipo public.tipo_inventario,
  p_agendada_para date,
  p_observacao text,
  p_produto_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_inventario_id uuid;
  v_produtos_informados integer;
  v_produtos_validos integer;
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

  if char_length(trim(p_titulo)) not between 3 and 150 then
    raise exception 'Título do inventário inválido';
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

  if coalesce(array_length(p_produto_ids, 1), 0) = 0 then
    raise exception 'Selecione ao menos um produto';
  end if;

  select count(distinct lista.produto_id)
  into v_produtos_informados
  from unnest(p_produto_ids) as lista(produto_id);

  select count(*)
  into v_produtos_validos
  from public.produtos
  where id = any(p_produto_ids)
    and empresa_id = v_empresa_id
    and ativo = true;

  if v_produtos_validos <> v_produtos_informados then
    raise exception 'A lista contém produto inválido';
  end if;

  insert into public.inventarios (
    empresa_id,
    local_id,
    titulo,
    tipo,
    agendada_para,
    observacao,
    criado_por
  )
  values (
    v_empresa_id,
    p_local_id,
    trim(p_titulo),
    p_tipo,
    p_agendada_para,
    nullif(trim(p_observacao), ''),
    auth.uid()
  )
  returning id into v_inventario_id;

  insert into public.inventario_itens (
    inventario_id,
    empresa_id,
    produto_id,
    lote_id,
    classe_abc_snapshot,
    saldo_sistema,
    custo_medio_snapshot
  )
  select
    v_inventario_id,
    v_empresa_id,
    produto.id,
    lote.id,
    produto.classe_abc,
    case
      when produto.controla_lote
        then coalesce(
          lote.quantidade_disponivel,
          0
        )
      else coalesce(
        saldo.quantidade_atual,
        0
      )
    end,
    produto.custo_medio
  from public.produtos as produto
  left join public.saldos_estoque as saldo
    on saldo.produto_id = produto.id
    and saldo.local_id = p_local_id
  left join public.lotes as lote
    on produto.controla_lote = true
    and lote.produto_id = produto.id
    and lote.local_id = p_local_id
    and lote.quantidade_disponivel > 0
  where produto.id = any(p_produto_ids)
    and produto.empresa_id = v_empresa_id
    and produto.ativo = true;

  perform public.registrar_auditoria(
    v_empresa_id,
    'CRIAR_INVENTARIO',
    'inventarios',
    v_inventario_id::text,
    null,
    jsonb_build_object(
      'titulo', trim(p_titulo),
      'tipo', p_tipo,
      'local_id', p_local_id,
      'quantidade_produtos',
        v_produtos_informados
    ),
    nullif(trim(p_observacao), '')
  );

  return v_inventario_id;
end;
$$;

-- Registra a quantidade encontrada pelo responsável.
create or replace function public.registrar_contagem_inventario(
  p_item_id uuid,
  p_quantidade_contada numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_inventario_id uuid;
  v_produto_id uuid;
  v_status public.status_inventario;
  v_permite_fracionamento boolean;
  v_quantidade_anterior numeric(14, 3);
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

  if p_quantidade_contada < 0 then
    raise exception 'Quantidade contada inválida';
  end if;

  select
    item.inventario_id,
    item.produto_id,
    item.quantidade_contada,
    inventario.status,
    unidade.permite_fracionamento
  into
    v_inventario_id,
    v_produto_id,
    v_quantidade_anterior,
    v_status,
    v_permite_fracionamento
  from public.inventario_itens as item
  inner join public.inventarios as inventario
    on inventario.id = item.inventario_id
  inner join public.produtos as produto
    on produto.id = item.produto_id
  inner join public.unidades_medida as unidade
    on unidade.id = produto.unidade_medida_id
  where item.id = p_item_id
    and item.empresa_id = v_empresa_id
  for update of item, inventario;

  if not found then
    raise exception 'Item de inventário inválido';
  end if;

  if v_status <> 'em_contagem' then
    raise exception 'O inventário não está em contagem';
  end if;

  if
    v_permite_fracionamento = false
    and p_quantidade_contada <>
      trunc(p_quantidade_contada)
  then
    raise exception 'A unidade não permite quantidade fracionada';
  end if;

  update public.inventario_itens
  set
    quantidade_contada = p_quantidade_contada,
    status = 'contado',
    contado_por = auth.uid(),
    contado_em = now()
  where id = p_item_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'REGISTRAR_CONTAGEM',
    'inventario_itens',
    p_item_id::text,
    jsonb_build_object(
      'quantidade_contada',
      v_quantidade_anterior
    ),
    jsonb_build_object(
      'quantidade_contada',
      p_quantidade_contada,
      'produto_id', v_produto_id
    ),
    null
  );
end;
$$;

-- Compara a contagem com o saldo e encaminha divergências.
create or replace function public.finalizar_contagem_inventario(
  p_inventario_id uuid
)
returns public.status_inventario
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_status public.status_inventario;
  v_novo_status public.status_inventario;
  v_limite_financeiro numeric(14, 2);
  v_pendentes integer;
  v_divergencias integer;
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

  select status
  into v_status
  from public.inventarios
  where id = p_inventario_id
    and empresa_id = v_empresa_id
  for update;

  if not found then
    raise exception 'Inventário inválido';
  end if;

  if v_status <> 'em_contagem' then
    raise exception 'O inventário não está em contagem';
  end if;

  select count(*)
  into v_pendentes
  from public.inventario_itens
  where inventario_id = p_inventario_id
    and quantidade_contada is null;

  if v_pendentes > 0 then
    raise exception 'Existem itens sem contagem';
  end if;

  select limite_aprovacao_inventario
  into v_limite_financeiro
  from public.empresas
  where id = v_empresa_id;

  update public.inventario_itens
  set
    exige_aprovacao = (
      divergencia <> 0
      and (
        percentual_divergencia > 5
        or valor_divergencia >
          v_limite_financeiro
      )
    ),
    status = case
      when divergencia = 0
        then 'reconciliado'
      else 'contado'
    end,
    reconciliado_por = case
      when divergencia = 0
        then auth.uid()
      else null
    end,
    reconciliado_em = case
      when divergencia = 0
        then now()
      else null
    end
  where inventario_id = p_inventario_id;

  select count(*)
  into v_divergencias
  from public.inventario_itens
  where inventario_id = p_inventario_id
    and divergencia <> 0;

  v_novo_status := case
    when v_divergencias > 0
      then 'aguardando_reconciliacao'
        ::public.status_inventario
    else 'concluido'
      ::public.status_inventario
  end;

  update public.inventarios
  set
    status = v_novo_status,
    finalizado_por = auth.uid(),
    contagem_finalizada_em = now(),
    concluido_em = case
      when v_novo_status = 'concluido'
        then now()
      else null
    end
  where id = p_inventario_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'FINALIZAR_CONTAGEM',
    'inventarios',
    p_inventario_id::text,
    jsonb_build_object(
      'status', v_status
    ),
    jsonb_build_object(
      'status', v_novo_status,
      'divergencias', v_divergencias
    ),
    null
  );

  return v_novo_status;
end;
$$;

-- Reconciliacão gerencial e ajuste formal do saldo.
create or replace function public.reconciliar_item_inventario(
  p_item_id uuid,
  p_causa text,
  p_observacao text,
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
  v_inventario_id uuid;
  v_produto_id uuid;
  v_local_id uuid;
  v_lote_id uuid;
  v_divergencia numeric(14, 3);
  v_saldo_anterior numeric(14, 3);
  v_saldo_posterior numeric(14, 3);
  v_custo_medio numeric(14, 2);
  v_controla_lote boolean;
  v_controla_validade boolean;
  v_status_inventario public.status_inventario;
  v_movimento_id uuid;
  v_documento text;
  v_itens_pendentes integer;
begin
  v_empresa_id := public.empresa_atual();

  if v_empresa_id is null then
    raise exception 'Usuário sem empresa ativa';
  end if;

  if not (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
  ) then
    raise exception 'A reconciliação exige perfil gestor'
      using errcode = '42501';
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
    raise exception 'Causa da divergência inválida';
  end if;

  if nullif(trim(p_observacao), '') is null then
    raise exception 'Explique a causa da divergência';
  end if;

  select
    item.inventario_id,
    item.produto_id,
    inventario.local_id,
    item.lote_id,
    item.divergencia,
    item.custo_medio_snapshot,
    inventario.status,
    produto.controla_lote,
    produto.controla_validade
  into
    v_inventario_id,
    v_produto_id,
    v_local_id,
    v_lote_id,
    v_divergencia,
    v_custo_medio,
    v_status_inventario,
    v_controla_lote,
    v_controla_validade
  from public.inventario_itens as item
  inner join public.inventarios as inventario
    on inventario.id = item.inventario_id
  inner join public.produtos as produto
    on produto.id = item.produto_id
  where item.id = p_item_id
    and item.empresa_id = v_empresa_id
  for update of item, inventario;

  if not found then
    raise exception 'Item de inventário inválido';
  end if;

  if v_status_inventario <>
    'aguardando_reconciliacao'
  then
    raise exception 'O inventário não aguarda reconciliação';
  end if;

  if v_divergencia is null or v_divergencia = 0 then
    raise exception 'O item não possui divergência';
  end if;

  if v_controla_lote and v_lote_id is null then
    if v_divergencia < 0 then
      raise exception 'Lote do ajuste não identificado';
    end if;

    if nullif(trim(p_numero_lote), '') is null then
      raise exception 'Informe o lote encontrado';
    end if;

    if v_controla_validade and p_validade is null then
      raise exception 'Informe a validade do lote';
    end if;

    if p_validade is not null and p_validade < current_date then
      raise exception 'A validade do lote está vencida';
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
      v_produto_id,
      v_local_id,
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
      where produto_id = v_produto_id
        and local_id = v_local_id
        and lower(numero_lote) =
          lower(trim(p_numero_lote))
      for update;
    end if;
  end if;

  insert into public.saldos_estoque (
    produto_id,
    local_id,
    empresa_id,
    quantidade_atual,
    quantidade_reservada
  )
  values (
    v_produto_id,
    v_local_id,
    v_empresa_id,
    0,
    0
  )
  on conflict (produto_id, local_id)
  do nothing;

  select quantidade_atual
  into v_saldo_anterior
  from public.saldos_estoque
  where produto_id = v_produto_id
    and local_id = v_local_id
  for update;

  v_saldo_posterior :=
    v_saldo_anterior + v_divergencia;

  if v_saldo_posterior < 0 then
    raise exception 'O ajuste deixaria o saldo negativo';
  end if;

  update public.saldos_estoque
  set
    quantidade_atual = v_saldo_posterior,
    atualizado_em = now()
  where produto_id = v_produto_id
    and local_id = v_local_id;

  if v_controla_lote then
    update public.lotes
    set quantidade_disponivel =
      quantidade_disponivel + v_divergencia
    where id = v_lote_id
      and quantidade_disponivel +
        v_divergencia >= 0;

    if not found then
      raise exception 'O ajuste deixaria o lote negativo';
    end if;
  end if;

  v_documento :=
    'INV-' || upper(
      left(v_inventario_id::text, 8)
    );

  perform set_config(
    'app.reconciliando_inventario',
    'true',
    true
  );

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
    v_produto_id,
    v_local_id,
    v_lote_id,
    auth.uid(),
    case
      when v_divergencia > 0
        then 'ajuste_entrada'
          ::public.tipo_movimento_estoque
      else 'ajuste_saida'
        ::public.tipo_movimento_estoque
    end,
    abs(v_divergencia),
    v_saldo_anterior,
    v_saldo_posterior,
    v_custo_medio,
    v_documento,
    trim(p_observacao)
  )
  returning id into v_movimento_id;

  update public.inventario_itens
  set
    status = 'reconciliado',
    causa_divergencia = p_causa,
    observacao_reconciliacao =
      trim(p_observacao),
    reconciliado_por = auth.uid(),
    reconciliado_em = now(),
    movimento_ajuste_id = v_movimento_id,
    lote_id = v_lote_id
  where id = p_item_id;

  select count(*)
  into v_itens_pendentes
  from public.inventario_itens
  where inventario_id = v_inventario_id
    and status <> 'reconciliado';

  if v_itens_pendentes = 0 then
    update public.inventarios
    set
      status = 'concluido',
      concluido_em = now()
    where id = v_inventario_id;
  end if;

  perform public.registrar_auditoria(
    v_empresa_id,
    'RECONCILIAR_INVENTARIO',
    'inventario_itens',
    p_item_id::text,
    jsonb_build_object(
      'saldo_sistema', v_saldo_anterior
    ),
    jsonb_build_object(
      'saldo_ajustado', v_saldo_posterior,
      'divergencia', v_divergencia,
      'causa', p_causa,
      'movimento_id', v_movimento_id
    ),
    trim(p_observacao)
  );

  return v_movimento_id;
end;
$$;

-- Impede alterações enquanto o item está em conferência.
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
    'devolucao_fornecedor'
  ) and exists (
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
  ) then
    raise exception 'Produto bloqueado por inventário em andamento';
  end if;

  return new;
end;
$$;

revoke all
on function public.criar_inventario(
  text,
  uuid,
  public.tipo_inventario,
  date,
  text,
  uuid[]
)
from public;

revoke all
on function public.registrar_contagem_inventario(
  uuid,
  numeric
)
from public;

revoke all
on function public.finalizar_contagem_inventario(uuid)
from public;

revoke all
on function public.reconciliar_item_inventario(
  uuid,
  text,
  text,
  text,
  date
)
from public;

revoke all
on function public.bloquear_movimento_em_inventario()
from public;

grant execute
on function public.criar_inventario(
  text,
  uuid,
  public.tipo_inventario,
  date,
  text,
  uuid[]
)
to authenticated;

grant execute
on function public.registrar_contagem_inventario(
  uuid,
  numeric
)
to authenticated;

grant execute
on function public.finalizar_contagem_inventario(uuid)
to authenticated;

grant execute
on function public.reconciliar_item_inventario(
  uuid,
  text,
  text,
  text,
  date
)
to authenticated;

create trigger movimentos_bloquear_inventario
before insert on public.movimentos_estoque
for each row
execute function public.bloquear_movimento_em_inventario();
