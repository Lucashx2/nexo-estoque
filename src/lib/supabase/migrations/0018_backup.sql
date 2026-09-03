-- Registra a geração de uma cópia de segurança completa.
create or replace function public.registrar_exportacao_backup(
  p_resumo jsonb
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

  if not public.usuario_tem_papel('administrador') then
    raise exception 'Usuário sem permissão'
      using errcode = '42501';
  end if;

  perform public.registrar_auditoria(
    v_empresa_id,
    'EXPORTAR_BACKUP',
    'sistema',
    v_empresa_id::text,
    null,
    p_resumo,
    'Cópia de segurança completa'
  );
end;
$$;

revoke all
on function public.registrar_exportacao_backup(jsonb)
from public;

grant execute
on function public.registrar_exportacao_backup(jsonb)
to authenticated;
