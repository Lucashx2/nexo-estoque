
create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  documento text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint empresas_nome_valido
    check (char_length(trim(nome)) >= 2)
);

create table public.usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  empresa_id uuid not null references public.empresas(id),
  nome text not null,
  email text not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint usuarios_nome_valido
    check (char_length(trim(nome)) >= 2),

  constraint usuarios_email_empresa_unico
    unique (empresa_id, email)
);

create table public.papeis (
  id smallint generated always as identity primary key,
  codigo text not null unique,
  nome text not null,
  descricao text not null
);

create table public.usuario_papeis (
  usuario_id uuid not null
    references public.usuarios(id) on delete cascade,

  papel_id smallint not null
    references public.papeis(id) on delete restrict,

  criado_em timestamptz not null default now(),

  primary key (usuario_id, papel_id)
);

create index usuarios_empresa_idx
  on public.usuarios (empresa_id);

create index usuario_papeis_usuario_idx
  on public.usuario_papeis (usuario_id);

insert into public.papeis (codigo, nome, descricao)
values
  (
    'administrador',
    'Administrador',
    'Gerencia usuários, perfis, configurações e importações.'
  ),
  (
    'gestor',
    'Gestor',
    'Define parâmetros, aprova ajustes e acompanha indicadores.'
  ),
  (
    'comprador',
    'Comprador',
    'Gerencia fornecedores e pedidos de compra.'
  ),
  (
    'operador',
    'Operador',
    'Executa cadastros, movimentações e contagens.'
  ),
  (
    'auditor',
    'Contador / Auditor',
    'Consulta relatórios e trilhas de auditoria.'
  );


alter table public.empresas enable row level security;
alter table public.usuarios enable row level security;
alter table public.papeis enable row level security;
alter table public.usuario_papeis enable row level security;