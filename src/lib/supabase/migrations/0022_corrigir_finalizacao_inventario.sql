create or replace function public.finalizar_contagem_inventario(
  p_inventario_id uuid
)
returns public.status_inventario
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_status public.status_inventario;
  v_novo_status public.status_inventario;
  v_limite_financeiro numeric(14, 2);
  v_pendentes integer;
  v_divergencias integer;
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

  select status
  into v_status
  from public.inventarios
  where id = p_inventario_id
    and empresa_id = v_empresa_id
  for update;

  if not found then
    raise exception 'Inventário inválido';
  end if;

  if v_status <> 'em_contagem' then
    raise exception 'O inventário não está em contagem';
  end if;

  select count(*)
  into v_pendentes
  from public.inventario_itens
  where inventario_id = p_inventario_id
    and quantidade_contada is null;

  if v_pendentes > 0 then
    raise exception 'Existem itens sem contagem';
  end if;

  select limite_aprovacao_inventario
  into v_limite_financeiro
  from public.empresas
  where id = v_empresa_id;

  update public.inventario_itens
  set
    exige_aprovacao = (
      divergencia <> 0
      and (
        percentual_divergencia > 5
        or valor_divergencia > v_limite_financeiro
      )
    ),
    status = case
      when divergencia = 0
        then 'reconciliado'::public.status_item_inventario
      else 'contado'::public.status_item_inventario
    end,
    reconciliado_por = case
      when divergencia = 0
        then auth.uid()
      else null
    end,
    reconciliado_em = case
      when divergencia = 0
        then now()
      else null
    end
  where inventario_id = p_inventario_id;

  select count(*)
  into v_divergencias
  from public.inventario_itens
  where inventario_id = p_inventario_id
    and divergencia <> 0;

  v_novo_status := case
    when v_divergencias > 0
      then 'aguardando_reconciliacao'::public.status_inventario
    else 'concluido'::public.status_inventario
  end;

  update public.inventarios
  set
    status = v_novo_status,
    finalizado_por = auth.uid(),
    contagem_finalizada_em = now(),
    concluido_em = case
      when v_novo_status = 'concluido'
        then now()
      else null
    end
  where id = p_inventario_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'FINALIZAR_CONTAGEM',
    'inventarios',
    p_inventario_id::text,
    jsonb_build_object(
      'status', v_status
    ),
    jsonb_build_object(
      'status', v_novo_status,
      'divergencias', v_divergencias
    ),
    null
  );

  return v_novo_status;
end;
$$;
