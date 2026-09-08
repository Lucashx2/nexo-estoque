begin;

-- Prepara a empresa e o responsável após o cadastro no Supabase Auth.
create or replace function public.preparar_novo_cadastro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_papel_id smallint;
  v_nome text;
  v_empresa_nome text;
begin
  v_nome := trim(coalesce(new.raw_user_meta_data ->> 'nome', ''));
  v_empresa_nome := trim(
    coalesce(new.raw_user_meta_data ->> 'empresa_nome', '')
  );

  if char_length(v_nome) not between 2 and 100 then
    raise exception 'Nome do responsável inválido';
  end if;

  if char_length(v_empresa_nome) not between 2 and 150 then
    raise exception 'Nome do negócio inválido';
  end if;

  if new.email is null then
    raise exception 'E-mail do responsável não informado';
  end if;

  select papel.id
  into v_papel_id
  from public.papeis as papel
  where papel.codigo = 'administrador';

  if v_papel_id is null then
    raise exception 'Papel administrador não encontrado';
  end if;

  insert into public.empresas (nome)
  values (v_empresa_nome)
  returning id into v_empresa_id;

  insert into public.usuarios (
    id,
    empresa_id,
    nome,
    email
  )
  values (
    new.id,
    v_empresa_id,
    v_nome,
    lower(new.email)
  );

  insert into public.usuario_papeis (
    usuario_id,
    papel_id
  )
  values (
    new.id,
    v_papel_id
  );

  return new;
end;
$$;

revoke all on function public.preparar_novo_cadastro()
from public, anon, authenticated;

drop trigger if exists auth_preparar_novo_cadastro on auth.users;

create trigger auth_preparar_novo_cadastro
after insert on auth.users
for each row
execute function public.preparar_novo_cadastro();

commit;
