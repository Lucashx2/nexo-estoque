create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null
    references public.empresas(id) on delete restrict,
  nome text not null,
  descricao text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint categorias_nome_valido
    check (char_length(trim(nome)) between 2 and 100)
);

create unique index categorias_empresa_nome_unico
on public.categorias (
  empresa_id,
  lower(nome)
);

create index categorias_empresa_idx
on public.categorias (
  empresa_id
);

create table public.unidades_medida (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null
    references public.empresas(id) on delete restrict,
  sigla text not null,
  nome text not null,
  permite_fracionamento boolean not null default false,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint unidades_sigla_valida
    check (char_length(trim(sigla)) between 1 and 10),

  constraint unidades_nome_valido
    check (char_length(trim(nome)) between 2 and 100)
);

create unique index unidades_empresa_sigla_unica
on public.unidades_medida (
  empresa_id,
  upper(sigla)
);

create unique index unidades_empresa_nome_unico
on public.unidades_medida (
  empresa_id,
  lower(nome)
);

create index unidades_empresa_idx
on public.unidades_medida (
  empresa_id
);

create or replace function public.atualizar_data_modificacao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

create trigger categorias_atualizar_data
before update on public.categorias
for each row
execute function public.atualizar_data_modificacao();

create trigger unidades_atualizar_data
before update on public.unidades_medida
for each row
execute function public.atualizar_data_modificacao();

alter table public.categorias
enable row level security;

alter table public.unidades_medida
enable row level security;

revoke all
on public.categorias
from anon;

revoke all
on public.unidades_medida
from anon;

revoke all
on public.categorias
from authenticated;

revoke all
on public.unidades_medida
from authenticated;

grant select, insert, update
on public.categorias
to authenticated;

grant select, insert, update
on public.unidades_medida
to authenticated;

create policy "consultar categorias da empresa"
on public.categorias
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);

create policy "cadastrar categorias"
on public.categorias
for insert
to authenticated
with check (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
  )
);

create policy "atualizar categorias"
on public.categorias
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

create policy "consultar unidades da empresa"
on public.unidades_medida
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);

create policy "cadastrar unidades"
on public.unidades_medida
for insert
to authenticated
with check (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
  )
);

create policy "atualizar unidades"
on public.unidades_medida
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