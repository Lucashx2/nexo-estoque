-- Usa o custo padrão enquanto o produto ainda não possui custo médio.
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
      nullif(produto.custo_medio, 0),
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


