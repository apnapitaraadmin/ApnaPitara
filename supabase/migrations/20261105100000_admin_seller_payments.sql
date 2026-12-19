begin;

do $$
declare
  missing_columns text[];
begin
  if to_regclass('public.sellers') is null
     or to_regclass('public.orders') is null
     or to_regclass('public.order_items') is null then
    raise exception
      'The public.sellers, public.orders, and public.order_items tables are required. Verify the existing schema before applying this migration.';
  end if;

  select array_agg(required.column_name)
    into missing_columns
  from (values
    ('sellers', 'id'),
    ('orders', 'id'),
    ('orders', 'order_number'),
    ('orders', 'created_at'),
    ('orders', 'order_status'),
    ('order_items', 'order_id'),
    ('order_items', 'seller_id'),
    ('order_items', 'id'),
    ('order_items', 'product_name'),
    ('order_items', 'sku'),
    ('order_items', 'colour'),
    ('order_items', 'size'),
    ('order_items', 'quantity'),
    ('order_items', 'unit_price'),
    ('order_items', 'line_total'),
    ('order_items', 'created_at')
  ) as required(table_name, column_name)
  where not exists (
    select 1
    from information_schema.columns column_info
    where column_info.table_schema = 'public'
      and column_info.table_name = required.table_name
      and column_info.column_name = required.column_name
  );

  if missing_columns is not null then
    raise exception
      'Seller settlements require these existing columns: %. Review the live database schema before applying this migration.',
      array_to_string(missing_columns, ', ');
  end if;

  if exists (
    select 1
    from information_schema.columns column_info
    where column_info.table_schema = 'public'
      and (
        (column_info.table_name = 'sellers' and column_info.column_name = 'id')
        or (column_info.table_name = 'orders' and column_info.column_name = 'id')
        or (column_info.table_name = 'order_items' and column_info.column_name in ('id', 'order_id', 'seller_id'))
      )
      and column_info.udt_name <> 'uuid'
  ) then
    raise exception
      'Seller settlements require UUID seller, order, and order-item identifiers. Review the live database schema before applying this migration.';
  end if;

  if to_regclass('public.seller_order_payables') is not null
     or to_regclass('public.seller_payments') is not null
     or to_regclass('public.seller_payment_allocations') is not null
     or to_regclass('public.seller_payment_adjustments') is not null
     or to_regclass('public.seller_expenses') is not null then
    raise exception
      'At least one seller settlement table already exists. Inspect the existing financial schema before applying this migration.';
  end if;
end
$$;

create table public.seller_order_payables (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete restrict,
  order_id uuid not null references public.orders(id) on delete restrict,
  payable_amount numeric(14, 2) not null check (payable_amount > 0),
  source text not null default 'admin_reconciliation'
    check (source in ('admin_reconciliation', 'order_snapshot')),
  reconciliation_note text not null
    check (length(btrim(reconciliation_note)) between 1 and 1000),
  is_on_hold boolean not null default false,
  hold_reason text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (seller_id, order_id),
  check (
    (is_on_hold and hold_reason is not null and length(btrim(hold_reason)) > 0)
    or (not is_on_hold and hold_reason is null)
  )
);

create table public.seller_payments (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete restrict,
  payment_reference text not null unique
    default ('SP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  payment_amount numeric(14, 2) not null check (payment_amount > 0),
  payment_date date not null,
  payment_mode text not null
    check (payment_mode in ('upi', 'bank_transfer', 'neft', 'imps', 'cash', 'other')),
  transaction_reference text,
  payment_proof_path text,
  idempotency_key uuid not null,
  payment_status text not null default 'recorded'
    check (payment_status in ('recorded', 'reversed')),
  remarks text,
  recorded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  reversed_at timestamptz,
  reversed_by uuid references auth.users(id) on delete restrict,
  reversal_reason text,
  unique (seller_id, idempotency_key),
  check (
    (payment_status = 'recorded' and reversed_at is null and reversed_by is null and reversal_reason is null)
    or (
      payment_status = 'reversed'
      and reversed_at is not null
      and reversed_by is not null
      and reversal_reason is not null
      and length(btrim(reversal_reason)) > 0
    )
  ),
  check (
    payment_proof_path is null
    or payment_proof_path ~ '^seller-payment-proofs/[0-9a-f-]{36}/[0-9a-f-]{36}/[^/]+$'
  )
);

create unique index seller_payments_transaction_reference_unique_idx
  on public.seller_payments (seller_id, lower(transaction_reference))
  where transaction_reference is not null and length(btrim(transaction_reference)) > 0;
create index seller_payments_seller_date_idx
  on public.seller_payments (seller_id, payment_date desc, created_at desc);

create table public.seller_payment_allocations (
  id uuid primary key default gen_random_uuid(),
  seller_payment_id uuid not null
    references public.seller_payments(id) on delete restrict,
  seller_order_payable_id uuid not null
    references public.seller_order_payables(id) on delete restrict,
  allocated_amount numeric(14, 2) not null check (allocated_amount > 0),
  created_at timestamptz not null default now(),
  unique (seller_payment_id, seller_order_payable_id)
);

create index seller_payment_allocations_payable_idx
  on public.seller_payment_allocations (seller_order_payable_id);

create table public.seller_payment_adjustments (
  id uuid primary key default gen_random_uuid(),
  seller_order_payable_id uuid not null
    references public.seller_order_payables(id) on delete restrict,
  seller_payment_id uuid references public.seller_payments(id) on delete restrict,
  adjustment_type text not null
    check (adjustment_type in ('debit', 'credit', 'reversal')),
  amount numeric(14, 2) not null check (amount > 0),
  reason text not null check (length(btrim(reason)) between 1 and 1000),
  reference text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (
    (adjustment_type = 'reversal' and seller_payment_id is not null)
    or (adjustment_type <> 'reversal' and seller_payment_id is null)
  )
);

create index seller_payment_adjustments_payable_idx
  on public.seller_payment_adjustments (seller_order_payable_id, created_at);

create table public.seller_expenses (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  seller_id uuid references public.sellers(id) on delete restrict,
  expense_type text not null check (expense_type in ('shipping', 'packaging', 'other')),
  amount numeric(14, 2) not null check (amount > 0),
  remarks text not null check (length(btrim(remarks)) between 1 and 1000),
  recorded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index seller_expenses_order_idx on public.seller_expenses (order_id, created_at);
create index seller_expenses_seller_idx on public.seller_expenses (seller_id, created_at);

create table public.seller_settlement_activity (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete restrict,
  seller_order_payable_id uuid
    references public.seller_order_payables(id) on delete restrict,
  seller_payment_id uuid references public.seller_payments(id) on delete restrict,
  event_type text not null,
  description text not null check (length(btrim(description)) between 1 and 1000),
  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object'),
  actor_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index seller_settlement_activity_seller_created_idx
  on public.seller_settlement_activity (seller_id, created_at desc);

create or replace view public.admin_seller_order_payable_balances
with (security_invoker = true)
as
with paid as (
  select
    allocation.seller_order_payable_id,
    sum(allocation.allocated_amount) as amount_paid
  from public.seller_payment_allocations allocation
  join public.seller_payments payment
    on payment.id = allocation.seller_payment_id
   and payment.payment_status = 'recorded'
  group by allocation.seller_order_payable_id
),
adjustments as (
  select
    adjustment.seller_order_payable_id,
    sum(adjustment.amount) filter (where adjustment.adjustment_type = 'debit')
      as debit_amount,
    sum(adjustment.amount) filter (where adjustment.adjustment_type = 'credit')
      as credit_amount
  from public.seller_payment_adjustments adjustment
  where adjustment.adjustment_type in ('debit', 'credit')
  group by adjustment.seller_order_payable_id
)
select
  payable.id,
  payable.seller_id,
  payable.order_id,
  orders.order_number,
  orders.created_at as order_created_at,
  payable.payable_amount
    + coalesce(adjustments.debit_amount, 0)
    - coalesce(adjustments.credit_amount, 0) as total_payable,
  coalesce(paid.amount_paid, 0)::numeric(14, 2) as amount_paid,
  payable.payable_amount
    + coalesce(adjustments.debit_amount, 0)
    - coalesce(adjustments.credit_amount, 0)
    - coalesce(paid.amount_paid, 0) as outstanding_amount,
  case
    when payable.is_on_hold then 'on_hold'
    when coalesce(paid.amount_paid, 0) = 0 then 'pending'
    when payable.payable_amount
      + coalesce(adjustments.debit_amount, 0)
      - coalesce(adjustments.credit_amount, 0)
      - coalesce(paid.amount_paid, 0) = 0 then 'fully_paid'
    else 'partially_paid'
  end as settlement_status,
  payable.source,
  payable.reconciliation_note,
  payable.is_on_hold,
  payable.hold_reason,
  payable.created_by,
  payable.created_at,
  payable.updated_at
from public.seller_order_payables payable
join public.orders orders on orders.id = payable.order_id
left join paid on paid.seller_order_payable_id = payable.id
left join adjustments on adjustments.seller_order_payable_id = payable.id;

create or replace view public.admin_seller_payment_summaries
with (security_invoker = true)
as
with payable_summary as (
  select
    seller_id,
    count(*)::integer as total_orders,
    sum(total_payable) as total_payable,
    sum(amount_paid) as total_paid,
    sum(outstanding_amount) as outstanding_balance,
    count(*) filter (where settlement_status = 'on_hold')::integer as held_orders,
    count(*) filter (where outstanding_amount > 0)::integer as unsettled_orders
  from public.admin_seller_order_payable_balances
  group by seller_id
),
order_summary as (
  select
    item.seller_id,
    count(distinct item.order_id) filter (
      where orders.order_status not in ('cancelled', 'returned')
    )::integer as total_orders,
    coalesce(sum(item.quantity) filter (
      where orders.order_status = 'delivered'
    ), 0)::integer as total_products_sold
  from public.order_items item
  join public.orders orders on orders.id = item.order_id
  group by item.seller_id
),
payment_summary as (
  select
    seller_id,
    max(payment_date) filter (where payment_status = 'recorded') as last_payment_date
  from public.seller_payments
  group by seller_id
)
select
  seller.id as seller_id,
  seller.seller_code,
  seller.seller_name,
  seller.mobile_number,
  seller.email,
  seller.address,
  seller.status as seller_status,
  coalesce(order_summary.total_orders, 0) as total_orders,
  coalesce(order_summary.total_products_sold, 0) as total_products_sold,
  coalesce(payable_summary.total_payable, 0)::numeric(14, 2) as total_payable,
  coalesce(payable_summary.total_paid, 0)::numeric(14, 2) as total_paid,
  coalesce(payable_summary.outstanding_balance, 0)::numeric(14, 2)
    as outstanding_balance,
  coalesce(payable_summary.held_orders, 0) as held_orders,
  coalesce(payable_summary.unsettled_orders, 0) as unsettled_orders,
  payment_summary.last_payment_date,
  (
    coalesce(order_summary.total_orders, 0) > 0
    or payable_summary.seller_id is not null
  ) as financial_activity,
  case
    when coalesce(payable_summary.held_orders, 0) > 0 then 'on_hold'
    when coalesce(payable_summary.total_payable, 0) = 0 then 'pending'
    when coalesce(payable_summary.total_paid, 0) = 0 then 'pending'
    when coalesce(payable_summary.outstanding_balance, 0) = 0 then 'fully_paid'
    else 'partially_paid'
  end as payment_status
from public.sellers seller
left join payable_summary on payable_summary.seller_id = seller.id
left join order_summary on order_summary.seller_id = seller.id
left join payment_summary on payment_summary.seller_id = seller.id;

create or replace view public.admin_seller_payment_dashboard
with (security_invoker = true)
as
select
  coalesce((
    select sum(total_payable)
    from public.admin_seller_payment_summaries
    where financial_activity
  ), 0)::numeric(14, 2) as total_seller_payable,
  coalesce((
    select sum(total_paid)
    from public.admin_seller_payment_summaries
    where financial_activity
  ), 0)::numeric(14, 2) as total_paid,
  coalesce((
    select sum(outstanding_balance)
    from public.admin_seller_payment_summaries
    where financial_activity
  ), 0)::numeric(14, 2) as pending_settlement,
  (
    select count(*)::integer
    from public.admin_seller_payment_summaries
    where financial_activity and payment_status = 'partially_paid'
  )
    as partially_paid_sellers,
  coalesce((
    select sum(amount_paid)
    from public.admin_seller_order_payable_balances
    where settlement_status = 'partially_paid'
  ), 0)::numeric(14, 2) as partially_paid_amount,
  coalesce((
    select sum(total_payable)
    from public.admin_seller_order_payable_balances
    where settlement_status = 'fully_paid'
  ), 0)::numeric(14, 2) as fully_settled,
  (
    select count(*)::integer
    from public.admin_seller_payment_summaries
    where financial_activity
  ) as seller_count,
  (
    select count(*)::integer
    from public.admin_seller_payment_summaries
    where financial_activity and payment_status = 'pending'
  ) as pending_sellers,
  (
    select count(*)::integer
    from public.admin_seller_payment_summaries
    where financial_activity and payment_status = 'fully_paid'
  ) as fully_paid_sellers,
  (
    select count(*)::integer
    from public.admin_seller_payment_summaries
    where financial_activity and payment_status = 'on_hold'
  ) as on_hold_sellers;

create or replace view public.admin_seller_expense_dashboard
with (security_invoker = true)
as
select
  coalesce(sum(amount), 0)::numeric(14, 2) as total_expenses,
  coalesce(sum(amount) filter (where expense_type = 'shipping'), 0)::numeric(14, 2)
    as shipping_expenses,
  coalesce(sum(amount) filter (where expense_type = 'packaging'), 0)::numeric(14, 2)
    as packaging_expenses,
  coalesce(sum(amount) filter (where expense_type = 'other'), 0)::numeric(14, 2)
    as other_expenses,
  count(*)::integer as expense_count
from public.seller_expenses;

alter table public.seller_order_payables enable row level security;
alter table public.seller_payments enable row level security;
alter table public.seller_payment_allocations enable row level security;
alter table public.seller_payment_adjustments enable row level security;
alter table public.seller_expenses enable row level security;
alter table public.seller_settlement_activity enable row level security;

revoke all on public.seller_order_payables, public.seller_payments,
  public.seller_payment_allocations, public.seller_payment_adjustments,
  public.seller_expenses, public.seller_settlement_activity
  from public, anon, authenticated;
grant select on public.seller_order_payables, public.seller_payments,
  public.seller_payment_allocations, public.seller_payment_adjustments,
  public.seller_expenses, public.seller_settlement_activity
  to authenticated;
revoke all on public.admin_seller_order_payable_balances,
  public.admin_seller_payment_summaries,
  public.admin_seller_payment_dashboard,
  public.admin_seller_expense_dashboard
  from public, anon, authenticated;
grant select on public.admin_seller_order_payable_balances,
  public.admin_seller_payment_summaries,
  public.admin_seller_payment_dashboard,
  public.admin_seller_expense_dashboard to authenticated;

create policy seller_order_payables_admin_read
  on public.seller_order_payables for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy seller_payments_admin_read
  on public.seller_payments for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy seller_payment_allocations_admin_read
  on public.seller_payment_allocations for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy seller_payment_adjustments_admin_read
  on public.seller_payment_adjustments for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy seller_expenses_admin_read
  on public.seller_expenses for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy seller_settlement_activity_admin_read
  on public.seller_settlement_activity for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create or replace function public.admin_reconcile_seller_order_payable(
  p_seller_id uuid,
  p_order_id uuid,
  p_payable_amount numeric,
  p_reconciliation_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payable_id uuid;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
     or auth.uid() is null then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if p_payable_amount is null or p_payable_amount <= 0
     or p_payable_amount <> round(p_payable_amount, 2)
     or p_reconciliation_note is null
     or length(btrim(p_reconciliation_note)) not between 1 and 1000 then
    raise exception 'A valid payable amount and reconciliation note are required.'
      using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.order_items item
    where item.order_id = p_order_id and item.seller_id = p_seller_id
  ) then
    raise exception 'The selected seller has no items in this order.'
      using errcode = '23514';
  end if;

  insert into public.seller_order_payables (
    seller_id, order_id, payable_amount, reconciliation_note, created_by
  ) values (
    p_seller_id, p_order_id, p_payable_amount,
    btrim(p_reconciliation_note), auth.uid()
  )
  returning id into v_payable_id;

  insert into public.seller_settlement_activity (
    seller_id, seller_order_payable_id, event_type, description, details, actor_id
  ) values (
    p_seller_id,
    v_payable_id,
    'payable_reconciled',
    'Seller order payable was manually reconciled.',
    jsonb_build_object(
      'order_id', p_order_id,
      'payable_amount', p_payable_amount,
      'source', 'admin_reconciliation'
    ),
    auth.uid()
  );

  return v_payable_id;
end
$$;

create or replace function public.admin_list_unreconciled_seller_orders(
  p_seller_id uuid,
  p_limit integer,
  p_offset integer
)
returns table (
  id uuid,
  order_number text,
  created_at timestamptz,
  total_count bigint
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
     or auth.uid() is null then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 100
     or p_offset is null or p_offset < 0 then
    raise exception 'Invalid order-list pagination.' using errcode = '22023';
  end if;

  return query
  select
    orders.id,
    orders.order_number::text,
    orders.created_at,
    count(*) over ()
  from public.orders orders
  where exists (
    select 1
    from public.order_items item
    where item.order_id = orders.id
      and item.seller_id = p_seller_id
  )
    and not exists (
      select 1
      from public.seller_order_payables payable
      where payable.order_id = orders.id
        and payable.seller_id = p_seller_id
    )
  order by orders.created_at desc, orders.id
  limit p_limit
  offset p_offset;
end
$$;

create or replace function public.admin_record_seller_payment(
  p_seller_id uuid,
  p_payment_amount numeric,
  p_payment_date date,
  p_payment_mode text,
  p_transaction_reference text,
  p_payment_proof_path text,
  p_idempotency_key uuid,
  p_remarks text,
  p_allocations jsonb
)
returns table (
  payment_id uuid,
  payment_reference text,
  allocated_amount numeric,
  unallocated_amount numeric
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment_id uuid;
  v_payment_reference text;
  v_existing public.seller_payments%rowtype;
  v_allocation_total numeric(14, 2);
  v_requested_count integer;
  v_locked_count integer;
  v_item record;
  v_balance numeric(14, 2);
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
     or auth.uid() is null then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if p_payment_amount is null or p_payment_amount <= 0
     or p_payment_amount <> round(p_payment_amount, 2)
     or p_payment_date is null
     or p_payment_mode is null
     or p_payment_mode not in ('upi', 'bank_transfer', 'neft', 'imps', 'cash', 'other')
     or p_idempotency_key is null
     or p_allocations is null or jsonb_typeof(p_allocations) <> 'array'
     or jsonb_array_length(p_allocations) = 0
     or (p_transaction_reference is not null and length(p_transaction_reference) > 200)
     or (p_remarks is not null and length(p_remarks) > 1000) then
    raise exception 'Invalid seller payment details.' using errcode = '22023';
  end if;
  if p_payment_proof_path is not null
     and p_payment_proof_path !~ (
       '^seller-payment-proofs/' || p_seller_id::text || '/'
       || p_idempotency_key::text || '/[^/]+$'
     ) then
    raise exception 'Invalid seller payment proof path.' using errcode = '22023';
  end if;

  select count(*), coalesce(sum(allocation.allocated_amount), 0)
    into v_requested_count, v_allocation_total
  from jsonb_to_recordset(p_allocations) as allocation(
    seller_order_payable_id uuid,
    allocated_amount numeric
  );
  if v_requested_count = 0
     or v_allocation_total <> p_payment_amount
     or exists (
       select allocation.seller_order_payable_id
       from jsonb_to_recordset(p_allocations) as allocation(
         seller_order_payable_id uuid,
         allocated_amount numeric
       )
       group by allocation.seller_order_payable_id
       having count(*) > 1
     )
     or exists (
       select 1
       from jsonb_to_recordset(p_allocations) as allocation(
         seller_order_payable_id uuid,
         allocated_amount numeric
       )
       where allocation.seller_order_payable_id is null
          or allocation.allocated_amount is null
          or allocation.allocated_amount <= 0
          or allocation.allocated_amount <> round(allocation.allocated_amount, 2)
     ) then
    raise exception 'Allocations must be positive, unique, and equal the payment amount.'
      using errcode = '22023';
  end if;

  select * into v_existing
  from public.seller_payments payment
  where payment.seller_id = p_seller_id
    and payment.idempotency_key = p_idempotency_key;
  if found then
    if v_existing.payment_status <> 'recorded' then
      raise exception 'This idempotency key belongs to a payment that has been reversed.'
        using errcode = '23514';
    end if;
    if v_existing.payment_amount is distinct from p_payment_amount
       or v_existing.payment_date is distinct from p_payment_date
       or v_existing.payment_mode is distinct from p_payment_mode
       or v_existing.transaction_reference is distinct from nullif(btrim(p_transaction_reference), '')
       or v_existing.remarks is distinct from nullif(btrim(p_remarks), '')
       or (
         select count(*)
         from public.seller_payment_allocations allocation
         where allocation.seller_payment_id = v_existing.id
       ) <> v_requested_count
       or exists (
         select 1
         from jsonb_to_recordset(p_allocations) as requested(
           seller_order_payable_id uuid,
           allocated_amount numeric
         )
         left join public.seller_payment_allocations allocation
           on allocation.seller_payment_id = v_existing.id
          and allocation.seller_order_payable_id = requested.seller_order_payable_id
          and allocation.allocated_amount = requested.allocated_amount
         where allocation.id is null
       ) then
      raise exception 'The idempotency key was already used for different payment details.'
        using errcode = '23505';
    end if;
    return query select v_existing.id, v_existing.payment_reference,
      v_existing.payment_amount, 0::numeric;
    return;
  end if;

  perform payable.id
  from public.seller_order_payables payable
  where payable.id in (
    select allocation.seller_order_payable_id
    from jsonb_to_recordset(p_allocations) as allocation(
      seller_order_payable_id uuid,
      allocated_amount numeric
    )
  )
  order by payable.id
  for update;
  get diagnostics v_locked_count = row_count;
  if v_locked_count <> v_requested_count then
    raise exception 'One or more seller payables no longer exist.'
      using errcode = '23503';
  end if;

  select * into v_existing
  from public.seller_payments payment
  where payment.seller_id = p_seller_id
    and payment.idempotency_key = p_idempotency_key
  for update;
  if found then
    if v_existing.payment_status <> 'recorded' then
      raise exception 'This idempotency key belongs to a payment that has been reversed.'
        using errcode = '23514';
    end if;
    if v_existing.payment_amount is distinct from p_payment_amount
       or v_existing.payment_date is distinct from p_payment_date
       or v_existing.payment_mode is distinct from p_payment_mode
       or v_existing.transaction_reference is distinct from nullif(btrim(p_transaction_reference), '')
       or v_existing.remarks is distinct from nullif(btrim(p_remarks), '')
       or (
         select count(*)
         from public.seller_payment_allocations allocation
         where allocation.seller_payment_id = v_existing.id
       ) <> v_requested_count
       or exists (
         select 1
         from jsonb_to_recordset(p_allocations) as requested(
           seller_order_payable_id uuid,
           allocated_amount numeric
         )
         left join public.seller_payment_allocations allocation
           on allocation.seller_payment_id = v_existing.id
          and allocation.seller_order_payable_id = requested.seller_order_payable_id
          and allocation.allocated_amount = requested.allocated_amount
         where allocation.id is null
       ) then
      raise exception 'The idempotency key was already used for different payment details.'
        using errcode = '23505';
    end if;
    return query select v_existing.id, v_existing.payment_reference,
      v_existing.payment_amount, 0::numeric;
    return;
  end if;

  for v_item in
    select
      allocation.seller_order_payable_id,
      allocation.allocated_amount,
      payable.seller_id,
      payable.is_on_hold,
      payable.payable_amount
        + coalesce((
          select sum(adjustment.amount)
          from public.seller_payment_adjustments adjustment
          where adjustment.seller_order_payable_id = payable.id
            and adjustment.adjustment_type = 'debit'
        ), 0)
        - coalesce((
          select sum(adjustment.amount)
          from public.seller_payment_adjustments adjustment
          where adjustment.seller_order_payable_id = payable.id
            and adjustment.adjustment_type = 'credit'
        ), 0)
        - coalesce((
          select sum(payment_allocation.allocated_amount)
          from public.seller_payment_allocations payment_allocation
          join public.seller_payments payment
            on payment.id = payment_allocation.seller_payment_id
           and payment.payment_status = 'recorded'
          where payment_allocation.seller_order_payable_id = payable.id
        ), 0) as outstanding
    from jsonb_to_recordset(p_allocations) as allocation(
      seller_order_payable_id uuid,
      allocated_amount numeric
    )
    join public.seller_order_payables payable
      on payable.id = allocation.seller_order_payable_id
  loop
    if v_item.seller_id <> p_seller_id then
      raise exception 'Every allocation must belong to the selected seller.'
        using errcode = '23514';
    end if;
    if v_item.is_on_hold then
      raise exception 'Payments cannot be allocated to an on-hold payable.'
        using errcode = '23514';
    end if;
    if v_item.allocated_amount > v_item.outstanding then
      raise exception 'An allocation exceeds the current outstanding payable.'
        using errcode = '23514';
    end if;
  end loop;

  insert into public.seller_payments (
    seller_id, payment_amount, payment_date, payment_mode,
    transaction_reference, payment_proof_path, idempotency_key,
    remarks, recorded_by
  ) values (
    p_seller_id,
    p_payment_amount,
    p_payment_date,
    p_payment_mode,
    nullif(btrim(p_transaction_reference), ''),
    p_payment_proof_path,
    p_idempotency_key,
    nullif(btrim(p_remarks), ''),
    auth.uid()
  )
  returning id, seller_payments.payment_reference
    into v_payment_id, v_payment_reference;

  insert into public.seller_payment_allocations (
    seller_payment_id, seller_order_payable_id, allocated_amount
  )
  select
    v_payment_id,
    allocation.seller_order_payable_id,
    allocation.allocated_amount
  from jsonb_to_recordset(p_allocations) as allocation(
    seller_order_payable_id uuid,
    allocated_amount numeric
  );

  insert into public.seller_settlement_activity (
    seller_id, seller_payment_id, event_type, description, details, actor_id
  ) values (
    p_seller_id,
    v_payment_id,
    'payment_recorded',
    'Seller payment was recorded and allocated.',
    jsonb_build_object(
      'payment_amount', p_payment_amount,
      'allocation_count', v_requested_count,
      'payment_reference', v_payment_reference
    ),
    auth.uid()
  );

  return query select v_payment_id, v_payment_reference, p_payment_amount, 0::numeric;
end
$$;

create or replace function public.admin_reverse_seller_payment(
  p_payment_id uuid,
  p_reason text,
  p_reference text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.seller_payments%rowtype;
  v_allocation record;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
     or auth.uid() is null then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if p_reason is null or length(btrim(p_reason)) not between 1 and 1000
     or (p_reference is not null and length(p_reference) > 200) then
    raise exception 'A reversal reason is required.' using errcode = '22023';
  end if;

  select * into v_payment
  from public.seller_payments
  where id = p_payment_id
  for update;
  if not found then
    raise exception 'Seller payment not found.' using errcode = 'P0002';
  end if;
  if v_payment.payment_status <> 'recorded' then
    raise exception 'This seller payment has already been reversed.'
      using errcode = '23514';
  end if;

  perform payable.id
  from public.seller_order_payables payable
  join public.seller_payment_allocations allocation
    on allocation.seller_order_payable_id = payable.id
  where allocation.seller_payment_id = p_payment_id
  order by payable.id
  for update of payable;

  update public.seller_payments
  set payment_status = 'reversed',
      reversed_at = now(),
      reversed_by = auth.uid(),
      reversal_reason = btrim(p_reason)
  where id = p_payment_id;

  for v_allocation in
    select allocation.seller_order_payable_id, allocation.allocated_amount
    from public.seller_payment_allocations allocation
    where allocation.seller_payment_id = p_payment_id
  loop
    insert into public.seller_payment_adjustments (
      seller_order_payable_id, seller_payment_id, adjustment_type,
      amount, reason, reference, created_by
    ) values (
      v_allocation.seller_order_payable_id,
      p_payment_id,
      'reversal',
      v_allocation.allocated_amount,
      btrim(p_reason),
      nullif(btrim(p_reference), ''),
      auth.uid()
    );
  end loop;

  insert into public.seller_settlement_activity (
    seller_id, seller_payment_id, event_type, description, details, actor_id
  ) values (
    v_payment.seller_id,
    p_payment_id,
    'payment_reversed',
    'Seller payment was reversed with an audit record.',
    jsonb_build_object(
      'payment_reference', v_payment.payment_reference,
      'reason', btrim(p_reason),
      'reference', nullif(btrim(p_reference), '')
    ),
    auth.uid()
  );
end
$$;

create or replace function public.admin_adjust_seller_order_payable(
  p_payable_id uuid,
  p_adjustment_type text,
  p_amount numeric,
  p_reason text,
  p_reference text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payable public.seller_order_payables%rowtype;
  v_amount_paid numeric(14, 2);
  v_effective_total numeric(14, 2);
  v_adjustment_id uuid;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
     or auth.uid() is null then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if p_adjustment_type is null
     or p_adjustment_type not in ('debit', 'credit')
     or p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2)
     or p_reason is null or length(btrim(p_reason)) not between 1 and 1000
     or (p_reference is not null and length(p_reference) > 200) then
    raise exception 'Invalid payable adjustment details.' using errcode = '22023';
  end if;

  select * into v_payable
  from public.seller_order_payables
  where id = p_payable_id
  for update;
  if not found then
    raise exception 'Seller payable not found.' using errcode = 'P0002';
  end if;

  select coalesce(sum(allocation.allocated_amount), 0)
    into v_amount_paid
  from public.seller_payment_allocations allocation
  join public.seller_payments payment
    on payment.id = allocation.seller_payment_id
   and payment.payment_status = 'recorded'
  where allocation.seller_order_payable_id = p_payable_id;

  select v_payable.payable_amount
      + coalesce(sum(adjustment.amount) filter (
        where adjustment.adjustment_type = 'debit'
      ), 0)
      - coalesce(sum(adjustment.amount) filter (
        where adjustment.adjustment_type = 'credit'
      ), 0)
    into v_effective_total
  from public.seller_payment_adjustments adjustment
  where adjustment.seller_order_payable_id = p_payable_id;

  if p_adjustment_type = 'credit'
     and v_effective_total - p_amount < v_amount_paid then
    raise exception 'A credit adjustment cannot reduce the payable below amounts already paid.'
      using errcode = '23514';
  end if;
  if p_adjustment_type = 'credit' and v_effective_total - p_amount <= 0 then
    raise exception 'A credit adjustment must leave a positive payable balance.'
      using errcode = '23514';
  end if;

  insert into public.seller_payment_adjustments (
    seller_order_payable_id, adjustment_type, amount, reason, reference, created_by
  ) values (
    p_payable_id, p_adjustment_type, p_amount, btrim(p_reason),
    nullif(btrim(p_reference), ''), auth.uid()
  )
  returning id into v_adjustment_id;

  insert into public.seller_settlement_activity (
    seller_id, seller_order_payable_id, event_type, description, details, actor_id
  ) values (
    v_payable.seller_id,
    p_payable_id,
    'payable_adjusted',
    'Seller payable was adjusted with an audit record.',
    jsonb_build_object(
      'adjustment_type', p_adjustment_type,
      'amount', p_amount,
      'reason', btrim(p_reason),
      'reference', nullif(btrim(p_reference), '')
    ),
    auth.uid()
  );

  return v_adjustment_id;
end
$$;

create or replace function public.admin_set_seller_payable_hold(
  p_payable_id uuid,
  p_is_on_hold boolean,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payable public.seller_order_payables%rowtype;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
     or auth.uid() is null then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if p_is_on_hold is null
     or (p_is_on_hold and (p_reason is null or length(btrim(p_reason)) not between 1 and 1000)) then
    raise exception 'A reason is required to place a payable on hold.'
      using errcode = '22023';
  end if;

  select * into v_payable
  from public.seller_order_payables
  where id = p_payable_id
  for update;
  if not found then
    raise exception 'Seller payable not found.' using errcode = 'P0002';
  end if;

  update public.seller_order_payables
  set is_on_hold = p_is_on_hold,
      hold_reason = case when p_is_on_hold then btrim(p_reason) else null end,
      updated_at = now()
  where id = p_payable_id;

  insert into public.seller_settlement_activity (
    seller_id, seller_order_payable_id, event_type, description, details, actor_id
  ) values (
    v_payable.seller_id,
    p_payable_id,
    case when p_is_on_hold then 'payable_placed_on_hold' else 'payable_released' end,
    case when p_is_on_hold then 'Seller payable was placed on hold.' else 'Seller payable hold was released.' end,
    jsonb_build_object('reason', nullif(btrim(p_reason), '')),
    auth.uid()
  );
end
$$;

create or replace function public.admin_record_seller_expense(
  p_order_id uuid,
  p_seller_id uuid,
  p_expense_type text,
  p_amount numeric,
  p_remarks text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expense_id uuid;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
     or auth.uid() is null then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2)
     or p_expense_type is null
     or p_expense_type not in ('shipping', 'packaging', 'other')
     or p_remarks is null or length(btrim(p_remarks)) not between 1 and 1000 then
    raise exception 'Invalid seller expense details.' using errcode = '22023';
  end if;
  if p_seller_id is not null and not exists (
    select 1 from public.order_items item
    where item.order_id = p_order_id and item.seller_id = p_seller_id
  ) then
    raise exception 'The selected seller has no items in this order.'
      using errcode = '23514';
  end if;

  insert into public.seller_expenses (
    order_id, seller_id, expense_type, amount, remarks, recorded_by
  ) values (
    p_order_id, p_seller_id, p_expense_type, p_amount, btrim(p_remarks), auth.uid()
  )
  returning id into v_expense_id;

  insert into public.seller_settlement_activity (
    seller_id, event_type, description, details, actor_id
  )
  select
    coalesce(p_seller_id, item.seller_id),
    'expense_recorded',
    'An order expense was recorded.',
    jsonb_build_object(
      'expense_id', v_expense_id,
      'order_id', p_order_id,
      'expense_type', p_expense_type,
      'amount', p_amount,
      'remarks', btrim(p_remarks)
    ),
    auth.uid()
  from (
    select distinct seller_id
    from public.order_items
    where order_id = p_order_id
      and (p_seller_id is null or seller_id = p_seller_id)
  ) item;

  return v_expense_id;
end
$$;

revoke all on function public.admin_reconcile_seller_order_payable(uuid, uuid, numeric, text)
  from public, anon;
revoke all on function public.admin_list_unreconciled_seller_orders(uuid, integer, integer)
  from public, anon;
revoke all on function public.admin_record_seller_payment(uuid, numeric, date, text, text, text, uuid, text, jsonb)
  from public, anon;
revoke all on function public.admin_reverse_seller_payment(uuid, text, text)
  from public, anon;
revoke all on function public.admin_adjust_seller_order_payable(uuid, text, numeric, text, text)
  from public, anon;
revoke all on function public.admin_set_seller_payable_hold(uuid, boolean, text)
  from public, anon;
revoke all on function public.admin_record_seller_expense(uuid, uuid, text, numeric, text)
  from public, anon;
grant execute on function public.admin_reconcile_seller_order_payable(uuid, uuid, numeric, text)
  to authenticated;
grant execute on function public.admin_list_unreconciled_seller_orders(uuid, integer, integer)
  to authenticated;
grant execute on function public.admin_record_seller_payment(uuid, numeric, date, text, text, text, uuid, text, jsonb)
  to authenticated;
grant execute on function public.admin_reverse_seller_payment(uuid, text, text)
  to authenticated;
grant execute on function public.admin_adjust_seller_order_payable(uuid, text, numeric, text, text)
  to authenticated;
grant execute on function public.admin_set_seller_payable_hold(uuid, boolean, text)
  to authenticated;
grant execute on function public.admin_record_seller_expense(uuid, uuid, text, numeric, text)
  to authenticated;

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'seller-payment-proofs',
  'seller-payment-proofs',
  false,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']::text[]
)
on conflict (id) do nothing;

do $$
declare
  existing_policy record;
begin
  if exists (
    select 1
    from storage.buckets
    where id = 'seller-payment-proofs' and public
  ) then
    raise exception
      'The seller-payment-proofs bucket is public. Make it private and review its access policies before applying this migration.';
  end if;

  update storage.buckets
  set public = false,
      file_size_limit = 8388608,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']::text[]
  where id = 'seller-payment-proofs';

  for existing_policy in
    select policyname, roles, qual, with_check
    from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
  loop
    if (
      coalesce(existing_policy.qual, '') || coalesce(existing_policy.with_check, '')
    ) ilike '%seller-payment-proofs%' then
      execute format('drop policy %I on storage.objects', existing_policy.policyname);
    elsif existing_policy.roles::text ~* '(anon|authenticated|public)'
       and (
         (
           existing_policy.qual is not null
           and (
             existing_policy.qual !~* 'bucket_id[[:space:]]*=[[:space:]]*''[^'']+'''
             or existing_policy.qual ~* '(^|[^a-z])or([^a-z]|$)'
             or existing_policy.qual ~* 'bucket_id[[:space:]]*(<>|!=|is[[:space:]]+(not[[:space:]]+)?distinct[[:space:]]+from|is[[:space:]]+(not[[:space:]]+)?null|not[[:space:]]+in)'
           )
         )
         or (
           existing_policy.with_check is not null
           and (
             existing_policy.with_check !~* 'bucket_id[[:space:]]*=[[:space:]]*''[^'']+'''
             or existing_policy.with_check ~* '(^|[^a-z])or([^a-z]|$)'
             or existing_policy.with_check ~* 'bucket_id[[:space:]]*(<>|!=|is[[:space:]]+(not[[:space:]]+)?distinct[[:space:]]+from|is[[:space:]]+(not[[:space:]]+)?null|not[[:space:]]+in)'
           )
         )
       ) then
      raise exception
        'A broad storage.objects policy (%) may grant access to seller-payment-proofs. Narrow or remove it, then reapply this migration.',
        existing_policy.policyname;
    end if;
  end loop;
end
$$;

create policy seller_payment_proofs_admin_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'seller-payment-proofs'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
create policy seller_payment_proofs_admin_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'seller-payment-proofs'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
commit;
