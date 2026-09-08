-- Remove a etapa de aprovação do fluxo de compras.
create or replace function public.alterar_status_pedido_compra(
  p_pedido_id uuid,
  p_novo_status public.status_pedido_compra,
  p_observacao text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_status_anterior public.status_pedido_compra;
  v_transicao_valida boolean := false;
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

  select status
  into v_status_anterior
  from public.pedidos_compra
  where id = p_pedido_id
    and empresa_id = v_empresa_id
  for update;

  if not found then
    raise exception 'Pedido inválido';
  end if;

  v_transicao_valida := case
    when v_status_anterior in (
      'rascunho',
      'em_revisao',
      'aprovado',
      'rejeitado'
    ) then p_novo_status in ('enviado', 'cancelado')
    when v_status_anterior = 'enviado'
      then p_novo_status = 'cancelado'
    when v_status_anterior in (
      'recebido',
      'parcialmente_recebido'
    ) then p_novo_status = 'encerrado'
    else false
  end;

  if not v_transicao_valida then
    raise exception 'Transição de status inválida';
  end if;

  if
    (
      p_novo_status = 'cancelado'
      or (
        v_status_anterior = 'parcialmente_recebido'
        and p_novo_status = 'encerrado'
      )
    )
    and nullif(trim(p_observacao), '') is null
  then
    raise exception 'Informe o motivo da decisão';
  end if;

  update public.pedidos_compra
  set
    status = p_novo_status,
    enviado_em = case
      when p_novo_status = 'enviado' then now()
      else enviado_em
    end,
    encerrado_em = case
      when p_novo_status = 'encerrado' then now()
      else encerrado_em
    end,
    cancelado_em = case
      when p_novo_status = 'cancelado' then now()
      else cancelado_em
    end,
    observacao = case
      when nullif(trim(p_observacao), '') is not null
        then concat_ws(
          E'\n',
          nullif(trim(observacao), ''),
          trim(p_observacao)
        )
      else observacao
    end
  where id = p_pedido_id;

  perform public.registrar_auditoria(
    v_empresa_id,
    'ALTERAR_STATUS_PEDIDO_COMPRA',
    'pedidos_compra',
    p_pedido_id::text,
    jsonb_build_object('status', v_status_anterior),
    jsonb_build_object('status', p_novo_status),
    nullif(trim(p_observacao), '')
  );
end;
$$;

revoke all
on function public.alterar_status_pedido_compra(
  uuid,
  public.status_pedido_compra,
  text
)
from public;

grant execute
on function public.alterar_status_pedido_compra(
  uuid,
  public.status_pedido_compra,
  text
)
to authenticated;
