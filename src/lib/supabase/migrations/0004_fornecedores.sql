create table public.fornecedores (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null
    references public.empresas(id) on delete restrict,
  razao_social text not null,
  nome_fantasia text,
  documento text,
  email text,
  telefone text,
  lead_time_padrao integer not null default 0,
  condicoes_compra text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint fornecedores_razao_social_valida
    check (
      char_length(trim(razao_social))
      between 2 and 150
    ),

  constraint fornecedores_lead_time_valido
    check (
      lead_time_padrao >= 0
      and lead_time_padrao <= 365
    )
);

create unique index fornecedores_empresa_documento_unico
on public.fornecedores (
  empresa_id,
  documento
)
where documento is not null
  and documento <> '';

create index fornecedores_empresa_idx
on public.fornecedores (
  empresa_id
);

create index fornecedores_empresa_razao_social_idx
on public.fornecedores (
  empresa_id,
  razao_social
);

create trigger fornecedores_atualizar_data
before update on public.fornecedores
for each row
execute function public.atualizar_data_modificacao();

alter table public.fornecedores
enable row level security;

revoke all
on public.fornecedores
from anon;

revoke all
on public.fornecedores
from authenticated;

grant select, insert, update
on public.fornecedores
to authenticated;

create policy "consultar fornecedores da empresa"
on public.fornecedores
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);

create policy "cadastrar fornecedores"
on public.fornecedores
for insert
to authenticated
with check (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('comprador')
  )
);

create policy "atualizar fornecedores"
on public.fornecedores
for update
to authenticated
using (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('comprador')
  )
)
with check (
  empresa_id = public.empresa_atual()
);