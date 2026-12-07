-- Copyright © 2026 Jhon Zarate · Desarrollador principal.
-- Adds principal-only profile listing, authorization, and access revocation.
alter table public.app_admins add column if not exists permissions jsonb not null default '{"inicio":true,"motos":true,"ordenes":true,"tablero":true,"repuestos":true,"cotizaciones":true,"agenda":true,"historial":true,"finanzas":true}'::jsonb;

create or replace function public.jbiker_principal_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select a.user_id from public.app_admins a where a.role = 'principal' limit 1
$$;
revoke all on function public.jbiker_principal_id() from public;
grant execute on function public.jbiker_principal_id() to authenticated;

drop policy if exists jbiker_admin_only on public.app_state;
create policy jbiker_admin_only on public.app_state for all to authenticated
  using ((select public.is_jbiker_admin()) and user_id = (select public.jbiker_principal_id()))
  with check ((select public.is_jbiker_admin()) and user_id = (select public.jbiker_principal_id()));

create or replace function public.jbiker_add_admin(admin_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id text;
begin
  if not public.is_jbiker_principal() then
    raise exception 'Solo el administrador principal puede autorizar otras cuentas.';
  end if;

  if admin_email is null or length(trim(admin_email)) = 0 then
    raise exception 'Ingresa el correo de una cuenta Neon Auth existente.';
  end if;

  select u.id into target_user_id
  from neon_auth."user" u
  where lower(u.email) = lower(trim(admin_email))
  limit 1;

  if target_user_id is null then
    raise exception 'No existe esa cuenta. La persona debe crear su cuenta JBiker antes de ser autorizada.';
  end if;

  insert into public.app_admins (user_id, role)
  values (target_user_id, 'admin')
  on conflict (user_id) do nothing;

  return true;
end;
$$;
revoke all on function public.jbiker_add_admin(text) from public;
grant execute on function public.jbiker_add_admin(text) to authenticated;

drop function if exists public.jbiker_list_admins();
create function public.jbiker_list_admins()
returns table (
  user_id text,
  email text,
  display_name text,
  profile_image text,
  role text,
  permissions jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_jbiker_principal() then
    raise exception 'Solo el administrador principal puede consultar perfiles.';
  end if;

  return query
    select a.user_id, u.email, u.name, u.image, a.role, a.permissions
    from public.app_admins a
    join neon_auth."user" u on u.id::text = a.user_id
    order by case when a.role = 'principal' then 0 else 1 end, lower(u.name), lower(u.email);
end;
$$;
revoke all on function public.jbiker_list_admins() from public;
grant execute on function public.jbiker_list_admins() to authenticated;

create or replace function public.jbiker_revoke_admin(admin_user_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_jbiker_principal() then
    raise exception 'Solo el administrador principal puede revocar perfiles.';
  end if;

  if admin_user_id is null or admin_user_id = public.jbiker_principal_id() then
    raise exception 'El perfil principal no se puede revocar.';
  end if;

  delete from public.app_admins
  where user_id = admin_user_id and role = 'admin';

  if not found then
    raise exception 'No existe un perfil administrador con ese identificador.';
  end if;

  return true;
end;
$$;
revoke all on function public.jbiker_revoke_admin(text) from public;
grant execute on function public.jbiker_revoke_admin(text) to authenticated;

create or replace function public.jbiker_set_admin_permissions(admin_user_id text, permission_map jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  allowed_keys text[] := array['inicio','motos','ordenes','tablero','repuestos','cotizaciones','agenda','historial','finanzas'];
begin
  if not public.is_jbiker_principal() then
    raise exception 'Solo el administrador principal puede modificar permisos.';
  end if;
  if admin_user_id is null or admin_user_id = public.jbiker_principal_id() then
    raise exception 'No se pueden modificar los permisos del administrador principal.';
  end if;
  if permission_map is null
     or jsonb_typeof(permission_map) is distinct from 'object'
     or not (permission_map ?& allowed_keys)
     or permission_map ->> 'inicio' is distinct from 'true'
     or exists (select 1 from jsonb_object_keys(permission_map) as item(key) where key <> all(allowed_keys))
     or exists (select 1 from jsonb_each(permission_map) as item(key, value) where jsonb_typeof(value) <> 'boolean') then
    raise exception 'El mapa de permisos no es válido. El Resumen debe permanecer habilitado.';
  end if;

  update public.app_admins
  set permissions = permission_map
  where user_id = admin_user_id and role = 'admin';
  if not found then
    raise exception 'No existe un perfil administrador con ese identificador.';
  end if;
  return true;
end;
$$;
revoke all on function public.jbiker_set_admin_permissions(text, jsonb) from public;
grant execute on function public.jbiker_set_admin_permissions(text, jsonb) to authenticated;

create or replace function public.jbiker_update_admin_profile(admin_user_id text, display_name text, permission_map jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  allowed_keys text[] := array['inicio','motos','ordenes','tablero','repuestos','cotizaciones','agenda','historial','finanzas'];
begin
  if not public.is_jbiker_principal() then
    raise exception 'Solo el administrador principal puede editar otros perfiles.';
  end if;
  if admin_user_id is null or admin_user_id = public.jbiker_principal_id() then
    raise exception 'El perfil principal debe actualizar sus datos desde Mi perfil.';
  end if;
  if display_name is null or length(trim(display_name)) = 0 or length(trim(display_name)) > 80 then
    raise exception 'El nombre debe tener entre 1 y 80 caracteres.';
  end if;
  if permission_map is null
     or jsonb_typeof(permission_map) is distinct from 'object'
     or not (permission_map ?& allowed_keys)
     or permission_map ->> 'inicio' is distinct from 'true'
     or exists (select 1 from jsonb_object_keys(permission_map) as item(key) where key <> all(allowed_keys))
     or exists (select 1 from jsonb_each(permission_map) as item(key, value) where jsonb_typeof(value) <> 'boolean') then
    raise exception 'El mapa de permisos no es válido. El Resumen debe permanecer habilitado.';
  end if;

  update neon_auth."user"
  set name = trim(display_name)
  where id::text = admin_user_id
    and exists (select 1 from public.app_admins a where a.user_id = admin_user_id and a.role = 'admin');
  if not found then
    raise exception 'No existe un administrador secundario con ese identificador.';
  end if;

  update public.app_admins
  set permissions = permission_map
  where user_id = admin_user_id and role = 'admin';
  return true;
end;
$$;
revoke all on function public.jbiker_update_admin_profile(text, text, jsonb) from public;
grant execute on function public.jbiker_update_admin_profile(text, text, jsonb) to authenticated;

create or replace function public.jbiker_get_my_permissions()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  user_permissions jsonb;
begin
  if not public.is_jbiker_admin() then
    raise exception 'La cuenta no está autorizada para JBiker.';
  end if;
  if public.is_jbiker_principal() then
    return '{"inicio":true,"motos":true,"ordenes":true,"tablero":true,"repuestos":true,"cotizaciones":true,"agenda":true,"historial":true,"finanzas":true}'::jsonb;
  end if;

  select a.permissions into user_permissions
  from public.app_admins a
  where a.user_id in (
    (select auth.user_id()),
    (select auth.jwt() ->> 'sub'),
    (select auth.jwt() ->> 'userId'),
    (select auth.jwt() ->> 'user_id')
  ) or exists (
    select 1 from neon_auth."user" u
    where u.id::text = a.user_id and lower(u.email) = lower((select auth.jwt() ->> 'email'))
  )
  limit 1;

  return coalesce(user_permissions, '{"inicio":true,"motos":true,"ordenes":true,"tablero":true,"repuestos":true,"cotizaciones":true,"agenda":true,"historial":true,"finanzas":true}'::jsonb);
end;
$$;
revoke all on function public.jbiker_get_my_permissions() from public;
grant execute on function public.jbiker_get_my_permissions() to authenticated;
