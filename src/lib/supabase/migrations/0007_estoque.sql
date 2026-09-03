create type public.tipo_movimento_estoque as enum (
  'saldo_inicial',
  'entrada',
  'saida',
  'devolucao_cliente',
  'devolucao_fornecedor',
  'ajuste_entrada',
  'ajuste_saida'
);

create table public.locais_estoque (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null
    references public.empresas(id) on delete restrict,
  nome text not null,
  tipo text not null default 'deposito',
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint locais_nome_valido
    check (
      char_length(trim(nome)) between 2 and 100
    ),

  constraint locais_tipo_valido
    check (
      tipo in (
        'principal',
        'loja',
        'deposito'
      )
    ),

  constraint locais_id_empresa_unico
    unique (
      id,
      empresa_id
    )
);

create unique index locais_empresa_nome_unico
on public.locais_estoque (
  empresa_id,
  lower(nome)
);

create index locais_empresa_idx
on public.locais_estoque (
  empresa_id
);

insert into public.locais_estoque (
  empresa_id,
  nome,
  tipo
)
select
  empresa.id,
  'Estoque principal',
  'principal'
from public.empresas as empresa
where not exists (
  select 1
  from public.locais_estoque as local
  where local.empresa_id = empresa.id
);

create or replace function public.criar_local_empresa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.locais_estoque (
    empresa_id,
    nome,
    tipo
  )
  values (
    new.id,
    'Estoque principal',
    'principal'
  );

  return new;
end;
$$;

create trigger empresas_criar_local
after insert on public.empresas
for each row
execute function public.criar_local_empresa();

create table public.saldos_estoque (
  produto_id uuid not null,
  local_id uuid not null,
  empresa_id uuid not null,
  quantidade_atual numeric(14, 3)
    not null default 0,
  quantidade_reservada numeric(14, 3)
    not null default 0,
  atualizado_em timestamptz not null default now(),

  primary key (
    produto_id,
    local_id
  ),

  constraint saldos_reserva_valida
    check (
      quantidade_reservada >= 0
      and quantidade_reservada <=
        greatest(quantidade_atual, 0)
    ),

  constraint saldos_produto_empresa_fk
    foreign key (
      produto_id,
      empresa_id
    )
    references public.produtos (
      id,
      empresa_id
    )
    on delete restrict,

  constraint saldos_local_empresa_fk
    foreign key (
      local_id,
      empresa_id
    )
    references public.locais_estoque (
      id,
      empresa_id
    )
    on delete restrict
);

create index saldos_empresa_idx
on public.saldos_estoque (
  empresa_id
);

create index saldos_local_idx
on public.saldos_estoque (
  local_id
);

create table public.lotes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null,
  produto_id uuid not null,
  local_id uuid not null,
  numero_lote text not null,
  validade date,
  quantidade_disponivel numeric(14, 3)
    not null default 0,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint lotes_numero_valido
    check (
      char_length(trim(numero_lote))
      between 1 and 100
    ),

  constraint lotes_quantidade_valida
    check (
      quantidade_disponivel >= 0
    ),

  constraint lotes_id_empresa_unico
    unique (
      id,
      empresa_id
    ),

  constraint lotes_produto_empresa_fk
    foreign key (
      produto_id,
      empresa_id
    )
    references public.produtos (
      id,
      empresa_id
    )
    on delete restrict,

  constraint lotes_local_empresa_fk
    foreign key (
      local_id,
      empresa_id
    )
    references public.locais_estoque (
      id,
      empresa_id
    )
    on delete restrict
);

create unique index lotes_produto_local_numero_unico
on public.lotes (
  produto_id,
  local_id,
  lower(numero_lote)
);

create index lotes_empresa_idx
on public.lotes (
  empresa_id
);

create index lotes_produto_validade_idx
on public.lotes (
  produto_id,
  validade
);

create table public.movimentos_estoque (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null,
  produto_id uuid not null,
  local_id uuid not null,
  lote_id uuid,
  movimento_origem_id uuid
    references public.movimentos_estoque(id)
    on delete restrict,
  usuario_id uuid not null
    references public.usuarios(id)
    on delete restrict,
  tipo public.tipo_movimento_estoque not null,
  quantidade numeric(14, 3) not null,
  saldo_anterior numeric(14, 3) not null,
  saldo_posterior numeric(14, 3) not null,
  custo_unitario numeric(14, 2),
  documento_origem text,
  justificativa text,
  criado_em timestamptz not null default now(),

  constraint movimentos_quantidade_valida
    check (
      quantidade > 0
    ),

  constraint movimentos_custo_valido
    check (
      custo_unitario is null
      or custo_unitario >= 0
    ),

  constraint movimentos_produto_empresa_fk
    foreign key (
      produto_id,
      empresa_id
    )
    references public.produtos (
      id,
      empresa_id
    )
    on delete restrict,

  constraint movimentos_local_empresa_fk
    foreign key (
      local_id,
      empresa_id
    )
    references public.locais_estoque (
      id,
      empresa_id
    )
    on delete restrict,

  constraint movimentos_lote_empresa_fk
    foreign key (
      lote_id,
      empresa_id
    )
    references public.lotes (
      id,
      empresa_id
    )
    on delete restrict
);

create index movimentos_empresa_data_idx
on public.movimentos_estoque (
  empresa_id,
  criado_em desc
);

create index movimentos_produto_data_idx
on public.movimentos_estoque (
  produto_id,
  criado_em desc
);

create index movimentos_local_data_idx
on public.movimentos_estoque (
  local_id,
  criado_em desc
);

create index movimentos_documento_idx
on public.movimentos_estoque (
  documento_origem
);

create trigger locais_atualizar_data
before update on public.locais_estoque
for each row
execute function public.atualizar_data_modificacao();

create trigger lotes_atualizar_data
before update on public.lotes
for each row
execute function public.atualizar_data_modificacao();

alter table public.locais_estoque
enable row level security;

alter table public.saldos_estoque
enable row level security;

alter table public.lotes
enable row level security;

alter table public.movimentos_estoque
enable row level security;

revoke all
on public.locais_estoque
from anon;

revoke all
on public.saldos_estoque
from anon;

revoke all
on public.lotes
from anon;

revoke all
on public.movimentos_estoque
from anon;

revoke all
on public.locais_estoque
from authenticated;

revoke all
on public.saldos_estoque
from authenticated;

revoke all
on public.lotes
from authenticated;

revoke all
on public.movimentos_estoque
from authenticated;

grant select, insert, update
on public.locais_estoque
to authenticated;

grant select
on public.saldos_estoque
to authenticated;

grant select
on public.lotes
to authenticated;

grant select
on public.movimentos_estoque
to authenticated;

create policy "consultar locais da empresa"
on public.locais_estoque
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);

create policy "cadastrar locais"
on public.locais_estoque
for insert
to authenticated
with check (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
  )
);

create policy "atualizar locais"
on public.locais_estoque
for update
to authenticated
using (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
  )
)
with check (
  empresa_id = public.empresa_atual()
);

create policy "consultar saldos da empresa"
on public.saldos_estoque
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);

create policy "consultar lotes da empresa"
on public.lotes
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);

create policy "consultar movimentos da empresa"
on public.movimentos_estoque
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);