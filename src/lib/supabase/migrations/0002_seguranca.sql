create or replace function public.empresa_atual()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select usuario.empresa_id
  from public.usuarios as usuario
  where usuario.id = auth.uid()
    and usuario.ativo = true
$$;

create or replace function public.usuario_tem_papel(codigo_papel text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.usuario_papeis as vinculo
    inner join public.papeis as papel
      on papel.id = vinculo.papel_id
    inner join public.usuarios as usuario
      on usuario.id = vinculo.usuario_id
    where vinculo.usuario_id = auth.uid()
      and papel.codigo = codigo_papel
      and usuario.ativo = true
  )
$$;

create or replace function public.usuario_pertence_empresa(usuario_consultado uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.usuarios as usuario
    where usuario.id = usuario_consultado
      and usuario.empresa_id = public.empresa_atual()
  )
$$;

revoke all
on function public.empresa_atual()
from public;

revoke all
on function public.usuario_tem_papel(text)
from public;

revoke all
on function public.usuario_pertence_empresa(uuid)
from public;

grant execute
on function public.empresa_atual()
to authenticated;

grant execute
on function public.usuario_tem_papel(text)
to authenticated;

grant execute
on function public.usuario_pertence_empresa(uuid)
to authenticated;

revoke all on public.empresas from anon;
revoke all on public.usuarios from anon;
revoke all on public.papeis from anon;
revoke all on public.usuario_papeis from anon;

revoke all on public.empresas from authenticated;
revoke all on public.usuarios from authenticated;
revoke all on public.papeis from authenticated;
revoke all on public.usuario_papeis from authenticated;

grant select on public.empresas to authenticated;

grant select, insert, update
on public.usuarios
to authenticated;

grant select
on public.papeis
to authenticated;

grant select, insert, delete
on public.usuario_papeis
to authenticated;

create policy "consultar propria empresa"
on public.empresas
for select
to authenticated
using (
  id = public.empresa_atual()
);

create policy "consultar usuarios da empresa"
on public.usuarios
for select
to authenticated
using (
  empresa_id = public.empresa_atual()
);

create policy "administrador cadastra usuarios"
on public.usuarios
for insert
to authenticated
with check (
  empresa_id = public.empresa_atual()
  and public.usuario_tem_papel('administrador')
);

create policy "administrador atualiza usuarios"
on public.usuarios
for update
to authenticated
using (
  empresa_id = public.empresa_atual()
  and public.usuario_tem_papel('administrador')
)
with check (
  empresa_id = public.empresa_atual()
);

create policy "consultar papeis"
on public.papeis
for select
to authenticated
using (true);

create policy "consultar papeis dos usuarios da empresa"
on public.usuario_papeis
for select
to authenticated
using (
  public.usuario_pertence_empresa(usuario_id)
);

create policy "administrador atribui papeis"
on public.usuario_papeis
for insert
to authenticated
with check (
  public.usuario_tem_papel('administrador')
  and public.usuario_pertence_empresa(usuario_id)
);

create policy "administrador remove papeis"
on public.usuario_papeis
for delete
to authenticated
using (
  public.usuario_tem_papel('administrador')
  and public.usuario_pertence_empresa(usuario_id)
);