-- Copyright © 2026 Jhon Zarate · Desarrollador principal.
-- JBiker PostgreSQL schema for Neon.
-- Authentication and tenant authorization must be enforced by the server API.
-- Never connect a browser directly with the database owner credentials.

create extension if not exists pgcrypto;

create table if not exists public.workshops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.workshop_members (
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  user_id text not null,
  role text not null check (role in ('owner', 'admin', 'mechanic', 'cashier')),
  created_at timestamptz not null default now(),
  primary key (workshop_id, user_id)
);

create table if not exists public.motorcycles (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  plate text not null,
  brand text,
  model text,
  model_year integer,
  owner_name text not null,
  phone text,
  current_mileage integer,
  next_service_mileage integer,
  next_service_date date,
  registration_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workshop_id, plate)
);

create table if not exists public.parts (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  name text not null,
  reference text,
  compatibility text,
  stock numeric not null default 0 check (stock >= 0),
  min_stock numeric not null default 0 check (min_stock >= 0),
  average_cost numeric not null default 0,
  sale_price numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  motorcycle_id uuid references public.motorcycles(id) on delete set null,
  quote_number text not null,
  customer_name text not null,
  customer_phone text,
  status text not null default 'Pendiente',
  items jsonb not null default '[]'::jsonb,
  note text,
  total numeric not null default 0,
  valid_until date,
  approved_at timestamptz,
  rejected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workshop_id, quote_number)
);

create table if not exists public.work_orders (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  motorcycle_id uuid references public.motorcycles(id) on delete set null,
  quote_id uuid references public.quotes(id) on delete set null,
  order_number text not null,
  status text not null default 'Recibida',
  customer_name text not null,
  customer_phone text,
  mechanic_name text,
  commission_percent numeric not null default 0 check (commission_percent between 0 and 100),
  received_at timestamptz not null default now(),
  delivered_at timestamptz,
  mileage integer,
  fuel_level text,
  customer_request text,
  intake_inspection jsonb not null default '[]'::jsonb,
  intake_photos jsonb not null default '[]'::jsonb,
  customer_signature text,
  customer_acknowledged boolean not null default false,
  diagnosis text,
  work_performed text,
  parts_used jsonb not null default '[]'::jsonb,
  work_time_ms bigint not null default 0,
  active_work_started_at timestamptz,
  payments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workshop_id, order_number)
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  motorcycle_id uuid references public.motorcycles(id) on delete set null,
  customer_name text not null,
  customer_phone text,
  starts_at timestamptz not null,
  reason text not null,
  mechanic_name text,
  status text not null default 'Programada',
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  category text not null,
  detail text not null,
  amount numeric not null check (amount >= 0),
  payment_method text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  part_id uuid references public.parts(id) on delete set null,
  supplier text,
  quantity numeric not null check (quantity > 0),
  unit_cost numeric not null check (unit_cost >= 0),
  status text not null default 'Pedido al proveedor',
  ordered_at timestamptz not null default now(),
  expected_at date,
  received_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  part_id uuid references public.parts(id) on delete set null,
  movement_type text not null,
  quantity numeric not null,
  detail text,
  work_order_id uuid references public.work_orders(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.service_templates (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  name text not null,
  items jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists motorcycles_workshop_plate_idx on public.motorcycles(workshop_id, plate);
create index if not exists work_orders_workshop_status_idx on public.work_orders(workshop_id, status);
create index if not exists work_orders_motorcycle_idx on public.work_orders(motorcycle_id, received_at desc);
create index if not exists appointments_workshop_date_idx on public.appointments(workshop_id, starts_at);
create index if not exists inventory_movements_workshop_date_idx on public.inventory_movements(workshop_id, created_at desc);
