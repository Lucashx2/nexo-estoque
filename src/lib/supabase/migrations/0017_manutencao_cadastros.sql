create or replace function public.atualizar_produto(
  p_produto_id uuid,
  p_sku text,
  p_gtin text,
  p_descricao text,
  p_categoria_id uuid,
  p_unidade_medida_id uuid,
  p_custo_padrao numeric,
  p_estoque_minimo numeric,
  p_controla_lote boolean,
  p_controla_validade boolean,
  p_ativo boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_anterior jsonb;
  v_unidade_anterior uuid;
  v_controla_lote_anterior boolean;
  v_permite_fracionamento boolean;
  v_gtin text;
begin
  v_empresa_id := public.empresa_atual();

  if not (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('operador')
  ) then
    raise exception 'Usuário sem permissão'
      using errcode = '42501';
  end if;

  select
    unidade_medida_id,
    controla_lote,
    to_jsonb(produto)
  into
    v_unidade_anterior,
    v_controla_lote_anterior,
    v_anterior
  from public.produtos as produto
  where id = p_produto_id
    and empresa_id = v_empresa_id
  for update;

  if not found then
    raise exception 'Produto inválido';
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
    raise exception 'Unidade inválida';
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

  if exists (
    select 1
    from public.movimentos_estoque
    where produto_id = p_produto_id
  ) and (
    p_unidade_medida_id <> v_unidade_anterior
    or p_controla_lote <> v_controla_lote_anterior
  ) then
    raise exception 'Unidade e controle de lote não podem mudar após movimentações';
  end if;

  v_gtin := nullif(
    regexp_replace(coalesce(p_gtin, ''), '\D', '', 'g'),
    ''
  );

  update public.produtos
  set
    sku = upper(trim(p_sku)),
    gtin = v_gtin,
    descricao = trim(p_descricao),
    categoria_id = p_categoria_id,
    unidade_medida_id = p_unidade_medida_id,
    custo_padrao = p_custo_padrao,
    estoque_minimo = p_estoque_minimo,
    controla_lote = p_controla_lote,
    controla_validade = p_controla_validade,
    ativo = p_ativo,
    atualizado_em = now()
  where id = p_produto_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'ATUALIZAR_PRODUTO',
    'produtos',
    p_produto_id::text,
    v_anterior,
    jsonb_build_object(
      'sku', upper(trim(p_sku)),
      'gtin', v_gtin,
      'descricao', trim(p_descricao),
      'categoria_id', p_categoria_id,
      'unidade_medida_id', p_unidade_medida_id,
      'custo_padrao', p_custo_padrao,
      'estoque_minimo', p_estoque_minimo,
      'controla_lote', p_controla_lote,
      'controla_validade', p_controla_validade,
      'ativo', p_ativo
    ),
    null
  );
end;
$$;

create or replace function public.salvar_vinculo_fornecedor(
  p_produto_id uuid,
  p_fornecedor_id uuid,
  p_codigo_fornecedor text,
  p_custo_atual numeric,
  p_lote_minimo numeric,
  p_lead_time_dias integer,
  p_fornecedor_padrao boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_permite_fracionamento boolean;
  v_anterior jsonb;
begin
  v_empresa_id := public.empresa_atual();

  if not (
    public.usuario_tem_papel('administrador')
    or public.usuario_tem_papel('gestor')
    or public.usuario_tem_papel('operador')
    or public.usuario_tem_papel('comprador')
  ) then
    raise exception 'Usuário sem permissão'
      using errcode = '42501';
  end if;

  select unidade.permite_fracionamento
  into v_permite_fracionamento
  from public.produtos as produto
  inner join public.unidades_medida as unidade
    on unidade.id = produto.unidade_medida_id
  where produto.id = p_produto_id
    and produto.empresa_id = v_empresa_id;

  if not found then
    raise exception 'Produto inválido';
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

  if p_lote_minimo <= 0 or p_custo_atual < 0 then
    raise exception 'Custo ou lote mínimo inválido';
  end if;

  if
    v_permite_fracionamento = false
    and p_lote_minimo <> trunc(p_lote_minimo)
  then
    raise exception 'A unidade não permite lote fracionado';
  end if;

  select to_jsonb(vinculo)
  into v_anterior
  from public.produtos_fornecedores as vinculo
  where produto_id = p_produto_id
    and fornecedor_id = p_fornecedor_id;

  if p_fornecedor_padrao then
    update public.produtos_fornecedores
    set fornecedor_padrao = false
    where produto_id = p_produto_id
      and fornecedor_id <> p_fornecedor_id;
  end if;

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
    p_produto_id,
    p_fornecedor_id,
    v_empresa_id,
    nullif(trim(p_codigo_fornecedor), ''),
    p_custo_atual,
    p_lote_minimo,
    p_lead_time_dias,
    p_fornecedor_padrao
  )
  on conflict (produto_id, fornecedor_id)
  do update set
    codigo_fornecedor = excluded.codigo_fornecedor,
    custo_atual = excluded.custo_atual,
    lote_minimo = excluded.lote_minimo,
    lead_time_dias = excluded.lead_time_dias,
    fornecedor_padrao = excluded.fornecedor_padrao;

  perform public.registrar_auditoria(
    v_empresa_id,
    'SALVAR_FORNECEDOR_PRODUTO',
    'produtos_fornecedores',
    p_produto_id::text || ':' || p_fornecedor_id::text,
    v_anterior,
    jsonb_build_object(
      'codigo_fornecedor', p_codigo_fornecedor,
      'custo_atual', p_custo_atual,
      'lote_minimo', p_lote_minimo,
      'lead_time_dias', p_lead_time_dias,
      'fornecedor_padrao', p_fornecedor_padrao
    ),
    null
  );
end;
$$;

create or replace function public.remover_vinculo_fornecedor(
  p_produto_id uuid,
  p_fornecedor_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_anterior jsonb;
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

  if exists (
    select 1
    from public.pedidos_compra as pedido
    inner join public.pedidos_compra_itens as item
      on item.pedido_id = pedido.id
    where pedido.fornecedor_id = p_fornecedor_id
      and item.produto_id = p_produto_id
      and pedido.status in (
        'rascunho',
        'em_revisao',
        'aprovado',
        'enviado',
        'parcialmente_recebido'
      )
  ) then
    raise exception 'Existe pedido aberto para este vínculo';
  end if;

  select to_jsonb(vinculo)
  into v_anterior
  from public.produtos_fornecedores as vinculo
  where produto_id = p_produto_id
    and fornecedor_id = p_fornecedor_id
    and empresa_id = v_empresa_id;

  if not found then
    raise exception 'Vínculo inválido';
  end if;

  delete from public.produtos_fornecedores
  where produto_id = p_produto_id
    and fornecedor_id = p_fornecedor_id
    and empresa_id = v_empresa_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'REMOVER_FORNECEDOR_PRODUTO',
    'produtos_fornecedores',
    p_produto_id::text || ':' || p_fornecedor_id::text,
    v_anterior,
    null,
    null
  );
end;
$$;

create or replace function public.atualizar_fornecedor(
  p_fornecedor_id uuid,
  p_razao_social text,
  p_nome_fantasia text,
  p_documento text,
  p_email text,
  p_telefone text,
  p_lead_time_padrao integer,
  p_condicoes_compra text,
  p_ativo boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_anterior jsonb;
  v_documento text;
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

  v_documento := nullif(
    regexp_replace(coalesce(p_documento, ''), '\D', '', 'g'),
    ''
  );

  select to_jsonb(fornecedor)
  into v_anterior
  from public.fornecedores as fornecedor
  where id = p_fornecedor_id
    and empresa_id = v_empresa_id
  for update;

  if not found then
    raise exception 'Fornecedor inválido';
  end if;

  update public.fornecedores
  set
    razao_social = trim(p_razao_social),
    nome_fantasia = nullif(trim(p_nome_fantasia), ''),
    documento = v_documento,
    email = nullif(lower(trim(p_email)), ''),
    telefone = nullif(trim(p_telefone), ''),
    lead_time_padrao = p_lead_time_padrao,
    condicoes_compra = nullif(trim(p_condicoes_compra), ''),
    ativo = p_ativo,
    atualizado_em = now()
  where id = p_fornecedor_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'ATUALIZAR_FORNECEDOR',
    'fornecedores',
    p_fornecedor_id::text,
    v_anterior,
    jsonb_build_object(
      'razao_social', trim(p_razao_social),
      'nome_fantasia', p_nome_fantasia,
      'documento', v_documento,
      'email', p_email,
      'telefone', p_telefone,
      'lead_time_padrao', p_lead_time_padrao,
      'condicoes_compra', p_condicoes_compra,
      'ativo', p_ativo
    ),
    null
  );
end;
$$;

revoke all on function public.atualizar_produto(
  uuid, text, text, text, uuid, uuid, numeric,
  numeric, boolean, boolean, boolean
) from public;

revoke all on function public.salvar_vinculo_fornecedor(
  uuid, uuid, text, numeric, numeric, integer, boolean
) from public;

revoke all on function public.remover_vinculo_fornecedor(uuid, uuid)
from public;

revoke all on function public.atualizar_fornecedor(
  uuid, text, text, text, text, text, integer, text, boolean
) from public;

grant execute on function public.atualizar_produto(
  uuid, text, text, text, uuid, uuid, numeric,
  numeric, boolean, boolean, boolean
) to authenticated;

grant execute on function public.salvar_vinculo_fornecedor(
  uuid, uuid, text, numeric, numeric, integer, boolean
) to authenticated;

grant execute on function public.remover_vinculo_fornecedor(uuid, uuid)
to authenticated;

grant execute on function public.atualizar_fornecedor(
  uuid, text, text, text, text, text, integer, text, boolean
) to authenticated;
