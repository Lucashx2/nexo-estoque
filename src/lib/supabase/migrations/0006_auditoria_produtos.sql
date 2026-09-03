create table public.logs_auditoria (
  id bigint generated always as identity primary key,
  empresa_id uuid not null
    references public.empresas(id) on delete restrict,
  usuario_id uuid
    references public.usuarios(id) on delete set null,
  acao text not null,
  tabela_alvo text not null,
  registro_id text,
  dados_anteriores jsonb,
  dados_novos jsonb,
  justificativa text,
  criado_em timestamptz not null default now()
);

create index logs_auditoria_empresa_data_idx
on public.logs_auditoria (
  empresa_id,
  criado_em desc
);

create index logs_auditoria_registro_idx
on public.logs_auditoria (
  tabela_alvo,
  registro_id
);

alter table public.logs_auditoria
enable row level security;

revoke all
on public.logs_auditoria
from anon;

revoke all
on public.logs_auditoria
from authenticated;

grant select
on public.logs_auditoria
to authenticated;

create policy "consultar auditoria da empresa"
on public.logs_auditoria
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
  and (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('auditor')
  )
);

create or replace function public.registrar_auditoria(
  p_empresa_id uuid,
  p_acao text,
  p_tabela_alvo text,
  p_registro_id text,
  p_dados_anteriores jsonb,
  p_dados_novos jsonb,
  p_justificativa text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.logs_auditoria (
    empresa_id,
    usuario_id,
    acao,
    tabela_alvo,
    registro_id,
    dados_anteriores,
    dados_novos,
    justificativa
  )
  values (
    p_empresa_id,
    auth.uid(),
    p_acao,
    p_tabela_alvo,
    p_registro_id,
    p_dados_anteriores,
    p_dados_novos,
    p_justificativa
  );
end;
$$;

revoke all
on function public.registrar_auditoria(
  uuid,
  text,
  text,
  text,
  jsonb,
  jsonb,
  text
)
from public;

create or replace function public.cadastrar_produto(
  p_sku text,
  p_gtin text,
  p_descricao text,
  p_categoria_id uuid,
  p_unidade_medida_id uuid,
  p_custo_padrao numeric,
  p_estoque_minimo numeric,
  p_controla_lote boolean,
  p_controla_validade boolean,
  p_fornecedor_id uuid,
  p_codigo_fornecedor text,
  p_custo_atual numeric,
  p_lote_minimo numeric,
  p_lead_time_dias integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_produto_id uuid;
  v_gtin text;
  v_permite_fracionamento boolean;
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

  if not exists (
    select 1
    from public.categorias
    where id = p_categoria_id
      and empresa_id = v_empresa_id
      and ativo = true
  ) then
    raise exception 'Categoria inválida';
  end if;

  select permite_fracionamento
  into v_permite_fracionamento
  from public.unidades_medida
  where id = p_unidade_medida_id
    and empresa_id = v_empresa_id
    and ativo = true;

  if not found then
    raise exception 'Unidade de medida inválida';
  end if;

  if p_custo_padrao < 0 then
    raise exception 'Custo padrão inválido';
  end if;

  if p_estoque_minimo < 0 then
    raise exception 'Estoque mínimo inválido';
  end if;

  if
    v_permite_fracionamento = false
    and p_estoque_minimo <> trunc(p_estoque_minimo)
  then
    raise exception 'A unidade não permite estoque fracionado';
  end if;

  if p_controla_validade and not p_controla_lote then
    raise exception 'Controle de validade exige controle de lote';
  end if;

  v_gtin := nullif(
    regexp_replace(
      coalesce(p_gtin, ''),
      '\D',
      '',
      'g'
    ),
    ''
  );

  if p_fornecedor_id is not null then
    if not exists (
      select 1
      from public.fornecedores
      where id = p_fornecedor_id
        and empresa_id = v_empresa_id
        and ativo = true
    ) then
      raise exception 'Fornecedor inválido';
    end if;

    if p_lote_minimo <= 0 then
      raise exception 'Lote mínimo inválido';
    end if;

    if
      v_permite_fracionamento = false
      and p_lote_minimo <> trunc(p_lote_minimo)
    then
      raise exception 'A unidade não permite lote fracionado';
    end if;
  end if;

  insert into public.produtos (
    empresa_id,
    categoria_id,
    unidade_medida_id,
    sku,
    gtin,
    descricao,
    custo_padrao,
    estoque_minimo,
    controla_lote,
    controla_validade
  )
  values (
    v_empresa_id,
    p_categoria_id,
    p_unidade_medida_id,
    upper(trim(p_sku)),
    v_gtin,
    trim(p_descricao),
    p_custo_padrao,
    p_estoque_minimo,
    p_controla_lote,
    p_controla_validade
  )
  returning id into v_produto_id;

  if p_fornecedor_id is not null then
    insert into public.produtos_fornecedores (
      produto_id,
      fornecedor_id,
      empresa_id,
      codigo_fornecedor,
      custo_atual,
      lote_minimo,
      lead_time_dias,
      fornecedor_padrao
    )
    values (
      v_produto_id,
      p_fornecedor_id,
      v_empresa_id,
      nullif(trim(p_codigo_fornecedor), ''),
      coalesce(p_custo_atual, p_custo_padrao),
      p_lote_minimo,
      p_lead_time_dias,
      true
    );
  end if;

  perform public.registrar_auditoria(
    v_empresa_id,
    'CADASTRAR',
    'produtos',
    v_produto_id::text,
    null,
    jsonb_build_object(
      'sku', upper(trim(p_sku)),
      'gtin', v_gtin,
      'descricao', trim(p_descricao),
      'categoria_id', p_categoria_id,
      'unidade_medida_id', p_unidade_medida_id,
      'custo_padrao', p_custo_padrao,
      'estoque_minimo', p_estoque_minimo,
      'fornecedor_id', p_fornecedor_id
    ),
    null
  );

  return v_produto_id;
end;
$$;

revoke all
on function public.cadastrar_produto(
  text,
  text,
  text,
  uuid,
  uuid,
  numeric,
  numeric,
  boolean,
  boolean,
  uuid,
  text,
  numeric,
  numeric,
  integer
)
from public;

grant execute
on function public.cadastrar_produto(
  text,
  text,
  text,
  uuid,
  uuid,
  numeric,
  numeric,
  boolean,
  boolean,
  uuid,
  text,
  numeric,
  numeric,
  integer
)
to authenticated;