-- Copyright © 2026 Jhon Zarate · Desarrollador principal.
-- Create the app snapshot table used by cloud-sync.js.
-- Run on the JBiker production database after cloud-sync.sql and the admin functions exist.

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

