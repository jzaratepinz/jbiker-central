-- Copyright © 2026 Jhon Zarate · Desarrollador principal.
-- JBiker cloud sync: the principal is the first authorized account; only approved admins can access the app.
-- Run after enabling Neon Auth and the Neon Data API.

create table if not exists public.app_admins (
  user_id text primary key,
  role text not null default 'admin' check (role in ('principal', 'admin')),
  permissions jsonb not null default '{"inicio":true,"motos":true,"ordenes":true,"tablero":true,"repuestos":true,"cotizaciones":true,"agenda":true,"historial":true,"finanzas":true}'::jsonb
);
alter table public.app_admins add column if not exists permissions jsonb not null default '{"inicio":true,"motos":true,"ordenes":true,"tablero":true,"repuestos":true,"cotizaciones":true,"agenda":true,"historial":true,"finanzas":true}'::jsonb;
create unique index if not exists app_admins_single_principal
  on public.app_admins (role) where role = 'principal';
alter table public.app_admins enable row level security;
revoke all on public.app_admins from public, authenticated, anonymous;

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
grant usage on schema public to authenticated;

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

create table if not exists public.app_state (
  user_id text primary key default auth.user_id(),
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.app_state enable row level security;
drop policy if exists jbiker_admin_only on public.app_state;
create policy jbiker_admin_only on public.app_state for all to authenticated
  using ((select public.is_jbiker_admin()) and user_id = (select public.jbiker_principal_id()))
  with check ((select public.is_jbiker_admin()) and user_id = (select public.jbiker_principal_id()));
grant select, insert, update, delete on public.app_state to authenticated;

-- The normalized domain tables stay private until they receive their own RLS policies.
do $$
declare table_name text;
begin
  foreach table_name in array array[
    'workshops', 'workshop_members', 'motorcycles', 'parts', 'quotes',
    'work_orders', 'appointments', 'expenses', 'purchases',
    'inventory_movements', 'service_templates'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
  end loop;
end $$;
