-- Cria o perfil interno após o cadastro no provedor de acesso.
create or replace function public.cadastrar_perfil_usuario(
  p_usuario_id uuid,
  p_nome text,
  p_email text,
  p_papeis text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_quantidade_papeis integer;
begin
  v_empresa_id := public.empresa_atual();

  if not public.usuario_tem_papel('administrador') then
    raise exception 'Cadastro exige perfil administrador'
      using errcode = '42501';
  end if;

  if char_length(trim(p_nome)) < 2 then
    raise exception 'Nome inválido';
  end if;

  if nullif(lower(trim(p_email)), '') is null then
    raise exception 'E-mail inválido';
  end if;

  if coalesce(array_length(p_papeis, 1), 0) = 0 then
    raise exception 'Selecione ao menos um perfil';
  end if;

  select count(*)
  into v_quantidade_papeis
  from public.papeis
  where codigo = any(p_papeis);

  if v_quantidade_papeis <>
    coalesce(array_length(p_papeis, 1), 0)
  then
    raise exception 'Perfil inválido';
  end if;

  insert into public.usuarios (
    id,
    empresa_id,
    nome,
    email
  )
  values (
    p_usuario_id,
    v_empresa_id,
    trim(p_nome),
    lower(trim(p_email))
  );

  insert into public.usuario_papeis (
    usuario_id,
    papel_id
  )
  select
    p_usuario_id,
    papel.id
  from public.papeis as papel
  where papel.codigo = any(p_papeis);

  perform public.registrar_auditoria(
    v_empresa_id,
    'CADASTRAR_USUARIO',
    'usuarios',
    p_usuario_id::text,
    null,
    jsonb_build_object(
      'nome', trim(p_nome),
      'email', lower(trim(p_email)),
      'papeis', to_jsonb(p_papeis)
    ),
    null
  );
end;
$$;

-- Atualiza nome, situação e perfis sem permitir perder o último administrador.
create or replace function public.atualizar_perfil_usuario(
  p_usuario_id uuid,
  p_nome text,
  p_ativo boolean,
  p_papeis text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_anterior jsonb;
  v_era_administrador boolean;
  v_continua_administrador boolean;
  v_outros_administradores integer;
  v_quantidade_papeis integer;
begin
  v_empresa_id := public.empresa_atual();

  if not public.usuario_tem_papel('administrador') then
    raise exception 'Alteração exige perfil administrador'
      using errcode = '42501';
  end if;

  if char_length(trim(p_nome)) < 2 then
    raise exception 'Nome inválido';
  end if;

  if coalesce(array_length(p_papeis, 1), 0) = 0 then
    raise exception 'Selecione ao menos um perfil';
  end if;

  select count(*)
  into v_quantidade_papeis
  from public.papeis
  where codigo = any(p_papeis);

  if v_quantidade_papeis <>
    coalesce(array_length(p_papeis, 1), 0)
  then
    raise exception 'Perfil inválido';
  end if;

  select jsonb_build_object(
    'nome', usuario.nome,
    'email', usuario.email,
    'ativo', usuario.ativo,
    'papeis', coalesce((
      select jsonb_agg(papel.codigo order by papel.codigo)
      from public.usuario_papeis as vinculo
      inner join public.papeis as papel
        on papel.id = vinculo.papel_id
      where vinculo.usuario_id = usuario.id
    ), '[]'::jsonb)
  )
  into v_anterior
  from public.usuarios as usuario
  where usuario.id = p_usuario_id
    and usuario.empresa_id = v_empresa_id
  for update;

  if not found then
    raise exception 'Usuário inválido';
  end if;

  select exists (
    select 1
    from public.usuario_papeis as vinculo
    inner join public.papeis as papel
      on papel.id = vinculo.papel_id
    where vinculo.usuario_id = p_usuario_id
      and papel.codigo = 'administrador'
  )
  into v_era_administrador;

  v_continua_administrador :=
    'administrador' = any(p_papeis) and p_ativo;

  if p_usuario_id = auth.uid() and not p_ativo then
    raise exception 'Não é possível desativar o próprio usuário';
  end if;

  if
    p_usuario_id = auth.uid()
    and not v_continua_administrador
  then
    raise exception 'Não é possível remover o próprio perfil administrador';
  end if;

  if v_era_administrador and not v_continua_administrador then
    select count(distinct usuario.id)
    into v_outros_administradores
    from public.usuarios as usuario
    inner join public.usuario_papeis as vinculo
      on vinculo.usuario_id = usuario.id
    inner join public.papeis as papel
      on papel.id = vinculo.papel_id
    where usuario.empresa_id = v_empresa_id
      and usuario.ativo = true
      and usuario.id <> p_usuario_id
      and papel.codigo = 'administrador';

    if v_outros_administradores = 0 then
      raise exception 'A empresa deve manter um administrador ativo';
    end if;
  end if;

  update public.usuarios
  set
    nome = trim(p_nome),
    ativo = p_ativo,
    atualizado_em = now()
  where id = p_usuario_id;

  delete from public.usuario_papeis
  where usuario_id = p_usuario_id;

  insert into public.usuario_papeis (
    usuario_id,
    papel_id
  )
  select
    p_usuario_id,
    papel.id
  from public.papeis as papel
  where papel.codigo = any(p_papeis);

  perform public.registrar_auditoria(
    v_empresa_id,
    'ATUALIZAR_USUARIO',
    'usuarios',
    p_usuario_id::text,
    v_anterior,
    jsonb_build_object(
      'nome', trim(p_nome),
      'ativo', p_ativo,
      'papeis', to_jsonb(p_papeis)
    ),
    null
  );
end;
$$;

revoke all
on function public.cadastrar_perfil_usuario(
  uuid,
  text,
  text,
  text[]
)
from public;

revoke all
on function public.atualizar_perfil_usuario(
  uuid,
  text,
  boolean,
  text[]
)
from public;

grant execute
on function public.cadastrar_perfil_usuario(
  uuid,
  text,
  text,
  text[]
)
to authenticated;

grant execute
on function public.atualizar_perfil_usuario(
  uuid,
  text,
  boolean,
  text[]
)
to authenticated;
