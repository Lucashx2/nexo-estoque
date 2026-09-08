begin;

-- Desabilita a administração de usuários sem apagar contas ou histórico.
revoke execute on function public.cadastrar_perfil_usuario(uuid, text, text, text[])
from public, anon, authenticated;

revoke execute on function public.atualizar_perfil_usuario(uuid, text, boolean, text[])
from public, anon, authenticated;

revoke insert, update, delete on public.usuarios from anon, authenticated;
revoke insert, update, delete on public.usuario_papeis from anon, authenticated;

-- A auditoria de estoque continua ativa; apenas o complemento de credenciais sai.
drop trigger if exists auth_sincronizar_acesso_usuario on auth.users;
drop function if exists public.sincronizar_acesso_usuario();

commit;
