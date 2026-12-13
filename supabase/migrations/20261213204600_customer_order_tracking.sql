begin;

do $$
declare
  missing_columns text[];
begin
  if to_regclass('public.orders') is null
    or to_regclass('public.customers') is null
    or to_regclass('public.seller_fulfilments') is null then
    raise exception
      'The orders, customers, and seller_fulfilments tables are required for customer order tracking.';
  end if;

  select array_agg(required.table_name || '.' || required.column_name)
    into missing_columns
  from (values
    ('orders', 'id'),
    ('orders', 'customer_id'),
    ('orders', 'order_number'),
    ('orders', 'order_status'),
    ('orders', 'payment_status'),
    ('orders', 'created_at'),
    ('customers', 'id'),
    ('customers', 'auth_user_id'),
    ('customers', 'mobile_number'),
    ('seller_fulfilments', 'order_id'),
    ('seller_fulfilments', 'fulfilment_status'),
    ('seller_fulfilments', 'courier_name'),
    ('seller_fulfilments', 'tracking_number'),
    ('seller_fulfilments', 'expected_delivery_at'),
    ('seller_fulfilments', 'created_at')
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
      'Order tracking requires these missing columns: %.',
      array_to_string(missing_columns, ', ');
  end if;
end
$$;

create or replace function public.track_customer_order(
  p_order_number text,
  p_mobile text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.'
      using errcode = '42501';
  end if;

  if p_order_number is null
    or p_order_number !~ '^[A-Za-z0-9][A-Za-z0-9-]{3,39}$'
    or p_mobile is null
    or p_mobile !~ '^[0-9]{10}$' then
    raise exception 'Order number or mobile number is invalid.'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from auth.users u
    where u.id = auth.uid()
      and u.phone_confirmed_at is not null
      and u.phone = '+91' || p_mobile
  ) then
    raise exception 'Verify the registered mobile number using OTP.'
      using errcode = '42501';
  end if;

  select jsonb_build_object(
    'orderNumber', o.order_number,
    'orderStatus', o.order_status,
    'paymentStatus', o.payment_status,
    'createdAt', o.created_at,
    'fulfilments', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'status', sf.fulfilment_status,
            'courierName', sf.courier_name,
            'trackingNumber', sf.tracking_number,
            'expectedDeliveryAt', sf.expected_delivery_at
          )
          order by sf.created_at
        )
        from public.seller_fulfilments sf
        where sf.order_id = o.id
      ),
      '[]'::jsonb
    )
  )
  into v_result
  from public.orders o
  join public.customers c on c.id = o.customer_id
  where c.auth_user_id = auth.uid()
    and c.mobile_number = p_mobile
    and upper(o.order_number) = upper(p_order_number)
  limit 1;

  return v_result;
end;
$$;

revoke all on function public.track_customer_order(text, text) from public, anon;
grant execute on function public.track_customer_order(text, text) to authenticated;

commit;
