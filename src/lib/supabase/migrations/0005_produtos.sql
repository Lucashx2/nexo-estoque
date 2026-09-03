create or replace function public.gtin_valido(
  valor text
)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  soma integer := 0;
  tamanho integer;
  indice integer;
  peso integer := 3;
  digito_calculado integer;
begin
  tamanho := char_length(valor);

  if tamanho not in (8, 12, 13, 14) then
    return false;
  end if;

  if valor !~ '^[0-9]+$' then
    return false;
  end if;

  indice := tamanho - 1;

  while indice >= 1 loop
    soma := soma +
      substring(valor, indice, 1)::integer * peso;

    if peso = 3 then
      peso := 1;
    else
      peso := 3;
    end if;

    indice := indice - 1;
  end loop;

  digito_calculado :=
    (10 - (soma % 10)) % 10;

  return digito_calculado =
    substring(valor, tamanho, 1)::integer;
end;
$$;

alter table public.categorias
add constraint categorias_id_empresa_unico
unique (id, empresa_id);

alter table public.unidades_medida
add constraint unidades_id_empresa_unico
unique (id, empresa_id);

alter table public.fornecedores
add constraint fornecedores_id_empresa_unico
unique (id, empresa_id);

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null
    references public.empresas(id) on delete restrict,
  categoria_id uuid not null,
  unidade_medida_id uuid not null,
  sku text not null,
  gtin text,
  descricao text not null,
  custo_padrao numeric(14, 2) not null default 0,
  estoque_minimo numeric(14, 3) not null default 0,
  controla_lote boolean not null default false,
  controla_validade boolean not null default false,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint produtos_sku_valido
    check (
      char_length(trim(sku)) between 1 and 50
    ),

  constraint produtos_descricao_valida
    check (
      char_length(trim(descricao))
      between 2 and 200
    ),

  constraint produtos_custo_valido
    check (
      custo_padrao >= 0
    ),

  constraint produtos_estoque_minimo_valido
    check (
      estoque_minimo >= 0
    ),

  constraint produtos_validade_exige_lote
    check (
      controla_validade = false
      or controla_lote = true
    ),

  constraint produtos_gtin_valido
    check (
      gtin is null
      or public.gtin_valido(gtin)
    ),

  constraint produtos_categoria_empresa_fk
    foreign key (
      categoria_id,
      empresa_id
    )
    references public.categorias (
      id,
      empresa_id
    )
    on delete restrict,

  constraint produtos_unidade_empresa_fk
    foreign key (
      unidade_medida_id,
      empresa_id
    )
    references public.unidades_medida (
      id,
      empresa_id
    )
    on delete restrict
);

create unique index produtos_empresa_sku_unico
on public.produtos (
  empresa_id,
  lower(sku)
);

create unique index produtos_empresa_gtin_unico
on public.produtos (
  empresa_id,
  gtin
)
where gtin is not null;

create unique index produtos_id_empresa_unico
on public.produtos (
  id,
  empresa_id
);

create index produtos_empresa_idx
on public.produtos (
  empresa_id
);

create index produtos_categoria_idx
on public.produtos (
  categoria_id
);

create index produtos_unidade_idx
on public.produtos (
  unidade_medida_id
);

create table public.produtos_fornecedores (
  produto_id uuid not null,
  fornecedor_id uuid not null,
  empresa_id uuid not null,
  codigo_fornecedor text,
  custo_atual numeric(14, 2),
  lote_minimo numeric(14, 3) not null default 1,
  lead_time_dias integer,
  fornecedor_padrao boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  primary key (
    produto_id,
    fornecedor_id
  ),

  constraint produtos_fornecedores_custo_valido
    check (
      custo_atual is null
      or custo_atual >= 0
    ),

  constraint produtos_fornecedores_lote_valido
    check (
      lote_minimo > 0
    ),

  constraint produtos_fornecedores_lead_time_valido
    check (
      lead_time_dias is null
      or (
        lead_time_dias >= 0
        and lead_time_dias <= 365
      )
    ),

  constraint produtos_fornecedores_produto_fk
    foreign key (
      produto_id,
      empresa_id
    )
    references public.produtos (
      id,
      empresa_id
    )
    on delete cascade,

  constraint produtos_fornecedores_fornecedor_fk
    foreign key (
      fornecedor_id,
      empresa_id
    )
    references public.fornecedores (
      id,
      empresa_id
    )
    on delete restrict
);

create unique index produto_fornecedor_padrao_unico
on public.produtos_fornecedores (
  produto_id
)
where fornecedor_padrao = true;

create index produtos_fornecedores_empresa_idx
on public.produtos_fornecedores (
  empresa_id
);

create index produtos_fornecedores_fornecedor_idx
on public.produtos_fornecedores (
  fornecedor_id
);

create trigger produtos_atualizar_data
before update on public.produtos
for each row
execute function public.atualizar_data_modificacao();

create trigger produtos_fornecedores_atualizar_data
before update on public.produtos_fornecedores
for each row
execute function public.atualizar_data_modificacao();

alter table public.produtos
enable row level security;

alter table public.produtos_fornecedores
enable row level security;

revoke all
on public.produtos
from anon;

revoke all
on public.produtos_fornecedores
from anon;

revoke all
on public.produtos
from authenticated;

revoke all
on public.produtos_fornecedores
from authenticated;

grant select, insert, update
on public.produtos
to authenticated;

grant select, insert, update, delete
on public.produtos_fornecedores
to authenticated;

create policy "consultar produtos da empresa"
on public.produtos
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);

create policy "cadastrar produtos"
on public.produtos
for insert
to authenticated
with check (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('operador')
  )
);

create policy "atualizar produtos"
on public.produtos
for update
to authenticated
using (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('operador')
  )
)
with check (
  empresa_id = public.empresa_atual()
);

create policy "consultar fornecedores dos produtos"
on public.produtos_fornecedores
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);

create policy "vincular fornecedores aos produtos"
on public.produtos_fornecedores
for insert
to authenticated
with check (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('operador')
  )
);

create policy "atualizar fornecedores dos produtos"
on public.produtos_fornecedores
for update
to authenticated
using (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('operador')
  )
)
with check (
  empresa_id = public.empresa_atual()
);

create policy "desvincular fornecedores dos produtos"
on public.produtos_fornecedores
for delete
to authenticated
using (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('operador')
  )
);