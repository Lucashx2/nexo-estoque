create type public.metodo_previsao_demanda as enum (
  'media_movel',
  'suavizacao_exponencial'
);

create table public.parametros_estoque (
  produto_id uuid primary key,
  empresa_id uuid not null,
  metodo_previsao public.metodo_previsao_demanda
    not null default 'media_movel',
  meses_media integer not null default 3,
  alfa numeric(5, 4) not null default 0.3,
  fator_servico numeric(6, 3) not null default 1.65,
  demanda_anual numeric(14, 3) not null,
  custo_pedido numeric(14, 2) not null,
  taxa_manutencao_anual numeric(7, 4) not null,
  demanda_media_diaria numeric(14, 4) not null default 0,
  desvio_demanda_diaria numeric(14, 4) not null default 0,
  previsao_demanda_mensal numeric(14, 3) not null default 0,
  estoque_seguranca numeric(14, 3) not null default 0,
  ponto_reposicao numeric(14, 3) not null default 0,
  lote_economico numeric(14, 3) not null default 0,
  calculado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  constraint parametros_meses_validos
    check (meses_media between 2 and 12),

  constraint parametros_alfa_valido
    check (alfa > 0 and alfa <= 1),

  constraint parametros_fator_valido
    check (fator_servico >= 0 and fator_servico <= 5),

  constraint parametros_demanda_valida
    check (demanda_anual > 0),

  constraint parametros_custo_pedido_valido
    check (custo_pedido >= 0),

  constraint parametros_taxa_valida
    check (
      taxa_manutencao_anual > 0
      and taxa_manutencao_anual <= 1
    ),

  constraint parametros_produto_empresa_fk
    foreign key (produto_id, empresa_id)
    references public.produtos (id, empresa_id)
    on delete cascade
);

create index parametros_estoque_empresa_idx
on public.parametros_estoque (empresa_id);

create trigger parametros_estoque_atualizar_data
before update on public.parametros_estoque
for each row
execute function public.atualizar_data_modificacao();

alter table public.parametros_estoque
enable row level security;

revoke all on public.parametros_estoque from anon;
revoke all on public.parametros_estoque from authenticated;
grant select on public.parametros_estoque to authenticated;

create policy "consultar parâmetros da empresa"
on public.parametros_estoque
for select
to authenticated
using (empresa_id = public.empresa_atual());

-- Calcula previsão e políticas de estoque de um produto.
create or replace function public.calcular_politica_produto(
  p_produto_id uuid,
  p_empresa_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parametro public.parametros_estoque%rowtype;
  v_metodo public.metodo_previsao_demanda;
  v_demanda_media numeric(14, 4);
  v_desvio numeric(14, 4);
  v_previsao numeric(14, 3);
  v_estoque_seguranca numeric(14, 3);
  v_ponto_reposicao numeric(14, 3);
  v_lote_economico numeric(14, 3);
  v_custo_unitario numeric(14, 2);
  v_lead_time integer;
  v_mes record;
  v_primeira_medida boolean := true;
begin
  select *
  into v_parametro
  from public.parametros_estoque
  where produto_id = p_produto_id
    and empresa_id = p_empresa_id
  for update;

  if not found then
    return;
  end if;

  v_metodo := v_parametro.metodo_previsao;
  v_demanda_media :=
    v_parametro.demanda_anual / 365.0;

  select coalesce(stddev_pop(dia.demanda), 0)
  into v_desvio
  from (
    select
      calendario.data,
      greatest(
        coalesce(sum(
          case
            when movimento.tipo = 'saida'
              then movimento.quantidade
            when movimento.tipo = 'devolucao_cliente'
              then -movimento.quantidade
            else 0
          end
        ), 0),
        0
      ) as demanda
    from pg_catalog.generate_series(
      current_date - 89,
      current_date,
      '1 day'::interval
    ) as calendario(data)
    left join public.movimentos_estoque as movimento
      on movimento.empresa_id = p_empresa_id
      and movimento.produto_id = p_produto_id
      and movimento.criado_em::date = calendario.data::date
      and movimento.tipo in (
        'saida',
        'devolucao_cliente'
      )
    group by calendario.data
  ) as dia;

  v_previsao := 0;

  for v_mes in
    select
      periodo.mes,
      greatest(
        coalesce(sum(
          case
            when movimento.tipo = 'saida'
              then movimento.quantidade
            when movimento.tipo = 'devolucao_cliente'
              then -movimento.quantidade
            else 0
          end
        ), 0),
        0
      ) as demanda
    from pg_catalog.generate_series(
      date_trunc('month', current_date) -
        ((v_parametro.meses_media - 1) * interval '1 month'),
      date_trunc('month', current_date),
      interval '1 month'
    ) as periodo(mes)
    left join public.movimentos_estoque as movimento
      on movimento.empresa_id = p_empresa_id
      and movimento.produto_id = p_produto_id
      and movimento.criado_em >= periodo.mes
      and movimento.criado_em <
        periodo.mes + interval '1 month'
      and movimento.tipo in (
        'saida',
        'devolucao_cliente'
      )
    group by periodo.mes
    order by periodo.mes
  loop
    if v_metodo = 'media_movel' then
      v_previsao := v_previsao + v_mes.demanda;
    elsif v_primeira_medida then
      v_previsao := v_mes.demanda;
      v_primeira_medida := false;
    else
      v_previsao :=
        v_parametro.alfa * v_mes.demanda +
        (1 - v_parametro.alfa) * v_previsao;
    end if;
  end loop;

  if v_metodo = 'media_movel' then
    v_previsao :=
      v_previsao / v_parametro.meses_media;
  end if;

  if v_previsao = 0 then
    v_previsao := v_parametro.demanda_anual / 12.0;
  end if;

  select
    coalesce(
      vinculo.lead_time_dias,
      fornecedor.lead_time_padrao,
      0
    ),
    coalesce(
      vinculo.custo_atual,
      produto.custo_medio,
      produto.custo_padrao,
      0
    )
  into
    v_lead_time,
    v_custo_unitario
  from public.produtos as produto
  left join public.produtos_fornecedores as vinculo
    on vinculo.produto_id = produto.id
    and vinculo.fornecedor_padrao = true
  left join public.fornecedores as fornecedor
    on fornecedor.id = vinculo.fornecedor_id
  where produto.id = p_produto_id
    and produto.empresa_id = p_empresa_id;

  v_estoque_seguranca := round(
    greatest(
      v_parametro.fator_servico *
      v_desvio *
      sqrt(greatest(v_lead_time, 0)),
      0
    )::numeric,
    3
  );

  v_ponto_reposicao := round(
    greatest(
      v_demanda_media * greatest(v_lead_time, 0) +
      v_estoque_seguranca,
      0
    ),
    3
  );

  if
    v_custo_unitario > 0
    and v_parametro.custo_pedido > 0
  then
    v_lote_economico := round(
      sqrt(
        (
          2 * v_parametro.demanda_anual *
          v_parametro.custo_pedido
        ) /
        (
          v_parametro.taxa_manutencao_anual *
          v_custo_unitario
        )
      ),
      3
    );
  else
    v_lote_economico := 0;
  end if;

  update public.parametros_estoque
  set
    demanda_media_diaria = round(v_demanda_media, 4),
    desvio_demanda_diaria = round(v_desvio, 4),
    previsao_demanda_mensal = round(v_previsao, 3),
    estoque_seguranca = v_estoque_seguranca,
    ponto_reposicao = v_ponto_reposicao,
    lote_economico = v_lote_economico,
    calculado_em = now()
  where produto_id = p_produto_id
    and empresa_id = p_empresa_id;
end;
$$;

-- Salva os parâmetros informados pelo gestor.
create or replace function public.salvar_parametros_estoque(
  p_produto_id uuid,
  p_metodo public.metodo_previsao_demanda,
  p_meses_media integer,
  p_alfa numeric,
  p_fator_servico numeric,
  p_demanda_anual numeric,
  p_custo_pedido numeric,
  p_taxa_manutencao_anual numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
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
    from public.produtos
    where id = p_produto_id
      and empresa_id = v_empresa_id
      and ativo = true
  ) then
    raise exception 'Produto inválido';
  end if;

  insert into public.parametros_estoque (
    produto_id,
    empresa_id,
    metodo_previsao,
    meses_media,
    alfa,
    fator_servico,
    demanda_anual,
    custo_pedido,
    taxa_manutencao_anual
  )
  values (
    p_produto_id,
    v_empresa_id,
    p_metodo,
    p_meses_media,
    p_alfa,
    p_fator_servico,
    p_demanda_anual,
    p_custo_pedido,
    p_taxa_manutencao_anual
  )
  on conflict (produto_id)
  do update set
    metodo_previsao = excluded.metodo_previsao,
    meses_media = excluded.meses_media,
    alfa = excluded.alfa,
    fator_servico = excluded.fator_servico,
    demanda_anual = excluded.demanda_anual,
    custo_pedido = excluded.custo_pedido,
    taxa_manutencao_anual =
      excluded.taxa_manutencao_anual;

  perform public.calcular_politica_produto(
    p_produto_id,
    v_empresa_id
  );

  perform public.registrar_auditoria(
    v_empresa_id,
    'ATUALIZAR_POLITICA_ESTOQUE',
    'parametros_estoque',
    p_produto_id::text,
    null,
    jsonb_build_object(
      'metodo', p_metodo,
      'demanda_anual', p_demanda_anual,
      'custo_pedido', p_custo_pedido,
      'taxa_manutencao_anual',
        p_taxa_manutencao_anual
    ),
    'Parâmetros de reposição atualizados'
  );
end;
$$;

create or replace function public.recalcular_parametros_estoque(
  p_produto_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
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

  perform public.calcular_politica_produto(
    p_produto_id,
    v_empresa_id
  );
end;
$$;

-- Classifica os produtos pelo valor consumido no ano.
create or replace function public.recalcular_curva_abc()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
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

  with consumo as (
    select
      produto.id as produto_id,
      coalesce(sum(
        case
          when movimento.tipo = 'saida'
            then movimento.quantidade *
              coalesce(
                movimento.custo_unitario,
                produto.custo_medio,
                produto.custo_padrao,
                0
              )
          when movimento.tipo = 'devolucao_cliente'
            then -movimento.quantidade *
              coalesce(
                movimento.custo_unitario,
                produto.custo_medio,
                produto.custo_padrao,
                0
              )
          else 0
        end
      ), 0) as valor_consumido
    from public.produtos as produto
    left join public.movimentos_estoque as movimento
      on movimento.produto_id = produto.id
      and movimento.criado_em >= now() - interval '365 days'
      and movimento.tipo in (
        'saida',
        'devolucao_cliente'
      )
    where produto.empresa_id = v_empresa_id
      and produto.ativo = true
    group by produto.id
  ), acumulado as (
    select
      produto_id,
      valor_consumido,
      sum(valor_consumido) over (
        order by valor_consumido desc, produto_id
      ) as valor_acumulado,
      sum(valor_consumido) over () as valor_total
    from consumo
  ), classificacao as (
    select
      produto_id,
      case
        when valor_total <= 0 then 'C'
        when (
          valor_acumulado - valor_consumido
        ) / valor_total < 0.80 then 'A'
        when (
          valor_acumulado - valor_consumido
        ) / valor_total < 0.95 then 'B'
        else 'C'
      end as classe
    from acumulado
  )
  update public.produtos as produto
  set
    classe_abc = classificacao.classe,
    ultima_classificacao_abc_em = now()
  from classificacao
  where produto.id = classificacao.produto_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'RECALCULAR_CURVA_ABC',
    'produtos',
    null,
    null,
    jsonb_build_object(
      'periodo_dias', 365
    ),
    'Curva ABC recalculada'
  );
end;
$$;

-- Mantém os cálculos atualizados após mudanças de custo e prazo.
create or replace function public.atualizar_politica_por_vinculo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.calcular_politica_produto(
    new.produto_id,
    new.empresa_id
  );

  return new;
end;
$$;

create or replace function public.atualizar_politica_por_fornecedor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_produto record;
begin
  for v_produto in
    select produto_id, empresa_id
    from public.produtos_fornecedores
    where fornecedor_id = new.id
      and lead_time_dias is null
  loop
    perform public.calcular_politica_produto(
      v_produto.produto_id,
      v_produto.empresa_id
    );
  end loop;

  return new;
end;
$$;

create or replace function public.atualizar_politica_por_produto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.calcular_politica_produto(
    new.id,
    new.empresa_id
  );

  return new;
end;
$$;

create trigger produtos_fornecedores_recalcular_politica_insercao
after insert
on public.produtos_fornecedores
for each row
execute function public.atualizar_politica_por_vinculo();

create trigger produtos_fornecedores_recalcular_politica_atualizacao
after update of custo_atual, lead_time_dias,
  lote_minimo, fornecedor_padrao
on public.produtos_fornecedores
for each row
execute function public.atualizar_politica_por_vinculo();

create trigger fornecedores_recalcular_politica
after update of lead_time_padrao
on public.fornecedores
for each row
when (old.lead_time_padrao is distinct from new.lead_time_padrao)
execute function public.atualizar_politica_por_fornecedor();

create trigger produtos_recalcular_politica
after update of custo_medio, custo_padrao
on public.produtos
for each row
when (
  old.custo_medio is distinct from new.custo_medio
  or old.custo_padrao is distinct from new.custo_padrao
)
execute function public.atualizar_politica_por_produto();

revoke all
on function public.calcular_politica_produto(uuid, uuid)
from public;

revoke all
on function public.salvar_parametros_estoque(
  uuid,
  public.metodo_previsao_demanda,
  integer,
  numeric,
  numeric,
  numeric,
  numeric,
  numeric
)
from public;

revoke all
on function public.recalcular_parametros_estoque(uuid)
from public;

revoke all
on function public.recalcular_curva_abc()
from public;

grant execute
on function public.salvar_parametros_estoque(
  uuid,
  public.metodo_previsao_demanda,
  integer,
  numeric,
  numeric,
  numeric,
  numeric,
  numeric
)
to authenticated;

grant execute
on function public.recalcular_parametros_estoque(uuid)
to authenticated;

grant execute
on function public.recalcular_curva_abc()
to authenticated;
