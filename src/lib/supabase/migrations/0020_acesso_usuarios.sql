begin;

-- Mantém o cadastro e a auditoria alinhados às credenciais confirmadas.
create or replace function public.sincronizar_acesso_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
begin
  select empresa_id into v_empresa_id
  from public.usuarios where id = new.id;
  if v_empresa_id is null then return new; end if;

  if new.email is distinct from old.email then
    update public.usuarios
    set email = lower(new.email), atualizado_em = now()
    where id = new.id;

    insert into public.logs_auditoria (
      empresa_id, usuario_id, acao, tabela_alvo, registro_id,
      dados_anteriores, dados_novos, justificativa
    ) values (
      v_empresa_id, new.id, 'ALTERAR_EMAIL', 'usuarios', new.id::text,
      jsonb_build_object('email', old.email),
      jsonb_build_object('email', new.email),
      'Alteração efetivada pelo provedor de autenticação'
    );
  end if;

  if new.encrypted_password is distinct from old.encrypted_password then
    insert into public.logs_auditoria (
      empresa_id, usuario_id, acao, tabela_alvo, registro_id, justificativa
    ) values (
      v_empresa_id, new.id, 'ALTERAR_SENHA', 'usuarios', new.id::text,
      'Credencial atualizada no provedor de autenticação'
    );
  end if;
  return new;
end;
$$;

revoke all on function public.sincronizar_acesso_usuario() from public, anon, authenticated;
drop trigger if exists auth_sincronizar_acesso_usuario on auth.users;
create trigger auth_sincronizar_acesso_usuario
after update of email, encrypted_password on auth.users
for each row execute function public.sincronizar_acesso_usuario();

commit;
