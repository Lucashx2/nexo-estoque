alter table public.empresas
add column dias_alerta_validade integer not null default 30,
add column dias_sem_movimento integer not null default 90,
add column retencao_logs_dias integer not null default 365;

alter table public.empresas
add constraint empresas_dias_alerta_validos
check (dias_alerta_validade between 1 and 365),
add constraint empresas_dias_sem_movimento_validos
check (dias_sem_movimento between 1 and 3650),
add constraint empresas_retencao_logs_valida
check (retencao_logs_dias between 30 and 3650);

create view public.visao_posicao_estoque
with (security_invoker = true)
as
select
  produto.empresa_id,
  produto.id as produto_id,
  produto.sku,
  produto.gtin,
  produto.descricao,
  produto.classe_abc,
  categoria.nome as categoria,
  unidade.sigla as unidade_sigla,
  produto.estoque_minimo,
  produto.custo_medio,
  coalesce(saldo.quantidade_atual, 0) as quantidade_atual,
  coalesce(saldo.quantidade_reservada, 0)
    as quantidade_reservada,
  coalesce(saldo.quantidade_disponivel, 0)
    as quantidade_disponivel,
  round(
    coalesce(saldo.quantidade_atual, 0) *
    produto.custo_medio,
    2
  ) as valor_estoque,
  movimento.ultima_movimentacao,
  case
    when coalesce(saldo.quantidade_disponivel, 0) <= 0
      then 'ruptura'
    when coalesce(saldo.quantidade_disponivel, 0) <
      produto.estoque_minimo
      then 'baixo'
    else 'normal'
  end as situacao
from public.produtos as produto
inner join public.categorias as categoria
  on categoria.id = produto.categoria_id
inner join public.unidades_medida as unidade
  on unidade.id = produto.unidade_medida_id
left join (
  select
    produto_id,
    sum(quantidade_atual) as quantidade_atual,
    sum(quantidade_reservada) as quantidade_reservada,
    sum(quantidade_atual - quantidade_reservada)
      as quantidade_disponivel
  from public.saldos_estoque
  group by produto_id
) as saldo
  on saldo.produto_id = produto.id
left join (
  select
    produto_id,
    max(criado_em) as ultima_movimentacao
  from public.movimentos_estoque
  group by produto_id
) as movimento
  on movimento.produto_id = produto.id
where produto.ativo = true;

revoke all on public.visao_posicao_estoque from anon;
revoke all on public.visao_posicao_estoque from authenticated;
grant select on public.visao_posicao_estoque to authenticated;

create or replace function public.atualizar_configuracoes_empresa(
  p_dias_alerta_validade integer,
  p_dias_sem_movimento integer,
  p_retencao_logs_dias integer,
  p_limite_aprovacao_inventario numeric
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

  if not public.usuario_tem_papel('administrador') then
    raise exception 'Configuração exige perfil administrador'
      using errcode = '42501';
  end if;

  select jsonb_build_object(
    'dias_alerta_validade', dias_alerta_validade,
    'dias_sem_movimento', dias_sem_movimento,
    'retencao_logs_dias', retencao_logs_dias,
    'limite_aprovacao_inventario',
      limite_aprovacao_inventario
  )
  into v_anterior
  from public.empresas
  where id = v_empresa_id;

  update public.empresas
  set
    dias_alerta_validade = p_dias_alerta_validade,
    dias_sem_movimento = p_dias_sem_movimento,
    retencao_logs_dias = p_retencao_logs_dias,
    limite_aprovacao_inventario =
      p_limite_aprovacao_inventario,
    atualizado_em = now()
  where id = v_empresa_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'ATUALIZAR_CONFIGURACOES',
    'empresas',
    v_empresa_id::text,
    v_anterior,
    jsonb_build_object(
      'dias_alerta_validade', p_dias_alerta_validade,
      'dias_sem_movimento', p_dias_sem_movimento,
      'retencao_logs_dias', p_retencao_logs_dias,
      'limite_aprovacao_inventario',
        p_limite_aprovacao_inventario
    ),
    'Configurações operacionais atualizadas'
  );
end;
$$;

-- Remove registros que ultrapassaram a retenção configurada.
create or replace function public.limpar_logs_auditoria()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_retencao integer;
  v_excluidos integer;
begin
  v_empresa_id := public.empresa_atual();

  if not public.usuario_tem_papel('administrador') then
    raise exception 'Limpeza exige perfil administrador'
      using errcode = '42501';
  end if;

  select retencao_logs_dias
  into v_retencao
  from public.empresas
  where id = v_empresa_id;

  delete from public.logs_auditoria
  where empresa_id = v_empresa_id
    and criado_em < now() - make_interval(days => v_retencao);

  get diagnostics v_excluidos = row_count;

  perform public.registrar_auditoria(
    v_empresa_id,
    'LIMPAR_LOGS_AUDITORIA',
    'logs_auditoria',
    null,
    null,
    jsonb_build_object(
      'registros_excluidos', v_excluidos,
      'retencao_dias', v_retencao
    ),
    'Rotina de retenção executada'
  );

  return v_excluidos;
end;
$$;

revoke all
on function public.atualizar_configuracoes_empresa(
  integer,
  integer,
  integer,
  numeric
)
from public;

revoke all
on function public.limpar_logs_auditoria()
from public;

grant execute
on function public.atualizar_configuracoes_empresa(
  integer,
  integer,
  integer,
  numeric
)
to authenticated;

grant execute
on function public.limpar_logs_auditoria()
to authenticated;
