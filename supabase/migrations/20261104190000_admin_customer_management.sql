begin;

do $$
declare
  missing_columns text[];
begin
  if to_regclass('public.orders') is null then
    raise exception
      'The public.orders table is required. Apply the order-management schema before this migration.';
  end if;

  select array_agg(required.table_name || '.' || required.column_name)
    into missing_columns
  from (values
    ('customers', 'id'),
    ('customers', 'auth_user_id'),
    ('customers', 'customer_code'),
    ('customers', 'full_name'),
    ('customers', 'mobile_number'),
    ('customers', 'email'),
    ('customers', 'status'),
    ('customers', 'created_at'),
    ('customers', 'updated_at'),
    ('customer_addresses', 'id'),
    ('customer_addresses', 'customer_id'),
    ('customer_addresses', 'address_type'),
    ('customer_addresses', 'recipient_name'),
    ('customer_addresses', 'mobile_number'),
    ('customer_addresses', 'house_number'),
    ('customer_addresses', 'street'),
    ('customer_addresses', 'landmark'),
    ('customer_addresses', 'city'),
    ('customer_addresses', 'state'),
    ('customer_addresses', 'pincode'),
    ('customer_addresses', 'is_default'),
    ('customer_addresses', 'created_at'),
    ('customer_addresses', 'updated_at'),
    ('customer_activity', 'id'),
    ('customer_activity', 'customer_id'),
    ('customer_activity', 'event_type'),
    ('customer_activity', 'description'),
    ('customer_activity', 'details'),
    ('customer_activity', 'actor_id'),
    ('customer_activity', 'actor_type'),
    ('customer_activity', 'created_at')
  ) as required(table_name, column_name)
  where to_regclass('public.' || required.table_name) is not null
    and not exists (
      select 1
      from information_schema.columns column_info
      where column_info.table_schema = 'public'
        and column_info.table_name = required.table_name
        and column_info.column_name = required.column_name
    );

  if missing_columns is not null then
    raise exception
      'Existing customer tables are missing required columns: %. Review the schema before applying this migration.',
      array_to_string(missing_columns, ', ');
  end if;
end
$$;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid references auth.users(id) on delete set null,
  customer_code text not null unique
    default (
      'CUS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
    ),
  full_name text not null check (length(btrim(full_name)) between 1 and 160),
  mobile_number text not null check (mobile_number ~ '^[0-9]{10,15}$'),
  email text,
  status text not null default 'active'
    check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists customers_auth_user_id_unique_idx
  on public.customers (auth_user_id)
  where auth_user_id is not null;
create index if not exists customers_full_name_search_idx
  on public.customers (lower(full_name));
create index if not exists customers_mobile_number_idx
  on public.customers (mobile_number);
create index if not exists customers_email_search_idx
  on public.customers (lower(email))
  where email is not null;

create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  address_type text not null default 'home'
    check (address_type in ('home', 'office', 'other')),
  recipient_name text not null check (length(btrim(recipient_name)) between 1 and 160),
  mobile_number text not null check (mobile_number ~ '^[0-9]{10,15}$'),
  house_number text not null check (length(btrim(house_number)) between 1 and 160),
  street text not null check (length(btrim(street)) between 1 and 240),
  landmark text,
  city text not null check (length(btrim(city)) between 1 and 120),
  state text not null check (length(btrim(state)) between 1 and 120),
  pincode text not null check (pincode ~ '^[0-9]{6}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists customer_addresses_one_default_idx
  on public.customer_addresses (customer_id)
  where is_default;
create index if not exists customer_addresses_customer_id_idx
  on public.customer_addresses (customer_id, created_at);

create table if not exists public.customer_activity (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  event_type text not null,
  description text not null,
  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object'),
  actor_id uuid references auth.users(id) on delete set null,
  actor_type text not null default 'admin'
    check (actor_type in ('admin', 'customer', 'system')),
  created_at timestamptz not null default now()
);

create index if not exists customer_activity_customer_id_created_at_idx
  on public.customer_activity (customer_id, created_at desc);

alter table public.orders
  add column if not exists customer_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_customer_id_customers_fkey'
  ) then
    alter table public.orders
      add constraint orders_customer_id_customers_fkey
      foreign key (customer_id)
      references public.customers(id)
      on delete set null;
  end if;
end
$$;

create index if not exists orders_customer_id_created_at_idx
  on public.orders (customer_id, created_at desc);

create or replace view public.admin_customer_order_stats
with (security_invoker = true)
as
select
  c.id,
  c.auth_user_id,
  c.customer_code,
  c.full_name,
  c.mobile_number,
  c.email,
  c.status,
  c.created_at,
  c.updated_at,
  count(o.id)::integer as total_orders,
  count(o.id) filter (where o.order_status = 'delivered')::integer
    as delivered_orders,
  count(o.id) filter (where o.order_status = 'cancelled')::integer
    as cancelled_orders,
  count(o.id) filter (
    where o.order_status in ('return_requested', 'returned')
  )::integer as return_count,
  coalesce(sum(o.total_amount) filter (
    where o.order_status = 'delivered'
      and o.payment_status = 'paid'
  ), 0)::numeric(14, 2) as total_eligible_purchase_amount,
  avg(o.total_amount) filter (
    where o.order_status = 'delivered'
      and o.payment_status = 'paid'
  )::numeric(14, 2) as average_order_value,
  min(o.created_at) as first_order_at,
  max(o.created_at) as last_order_at
from public.customers c
left join public.orders o on o.customer_id = c.id
group by c.id;

alter table public.customers enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.customer_activity enable row level security;

revoke all on public.customers, public.customer_addresses,
  public.customer_activity from public, anon;
grant select, insert, update, delete on public.customers,
  public.customer_addresses, public.customer_activity to authenticated;
grant select on public.admin_customer_order_stats to authenticated;

drop policy if exists customers_admin_all on public.customers;
create policy customers_admin_all
  on public.customers for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists customer_addresses_admin_all on public.customer_addresses;
create policy customer_addresses_admin_all
  on public.customer_addresses for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists customer_activity_admin_all on public.customer_activity;
create policy customer_activity_admin_all
  on public.customer_activity for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

commit;
