-- Copyright © 2026 Jhon Zarate · Desarrollador principal.
-- Repair the JBiker principal authorization check without weakening RLS.
-- Safe to rerun on the production branch after Neon Auth and Data API are enabled.

create or replace function public.is_jbiker_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.app_admins a
    where a.user_id in (
      (select auth.user_id()),
      (select auth.jwt() ->> 'sub'),
      (select auth.jwt() ->> 'userId'),
      (select auth.jwt() ->> 'user_id')
    )
    or exists (
      select 1 from neon_auth."user" u
      where u.id::text = a.user_id
        and lower(u.email) = lower((select auth.jwt() ->> 'email'))
    )
  );
$$;
revoke all on function public.is_jbiker_admin() from public;
grant execute on function public.is_jbiker_admin() to authenticated;

create or replace function public.is_jbiker_principal()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.app_admins a
    where a.role = 'principal'
      and (
        a.user_id in (
          (select auth.user_id()),
          (select auth.jwt() ->> 'sub'),
          (select auth.jwt() ->> 'userId'),
          (select auth.jwt() ->> 'user_id')
        )
        or exists (
          select 1 from neon_auth."user" u
          where u.id::text = a.user_id
            and lower(u.email) = lower((select auth.jwt() ->> 'email'))
        )
      )
  );
$$;
revoke all on function public.is_jbiker_principal() from public;
grant execute on function public.is_jbiker_principal() to authenticated;

create or replace function public.jbiker_principal_id()
returns text language sql stable security definer set search_path = '' as $$
  select a.user_id from public.app_admins a where a.role = 'principal' limit 1
$$;
revoke all on function public.jbiker_principal_id() from public;
grant execute on function public.jbiker_principal_id() to authenticated;

