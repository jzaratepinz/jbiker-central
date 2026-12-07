-- Copyright © 2026 Jhon Zarate · Desarrollador principal.
-- Adds principal-only profile listing, authorization, and access revocation.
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

create or replace function public.jbiker_list_admins()
returns table (
  user_id text,
  email text,
  display_name text,
  profile_image text,
  role text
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
    select a.user_id, u.email, u.name, u.image, a.role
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

