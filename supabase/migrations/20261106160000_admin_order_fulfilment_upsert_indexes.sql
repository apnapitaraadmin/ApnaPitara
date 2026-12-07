begin;

do $$
begin
  if to_regclass('public.seller_fulfilments') is null
     or to_regclass('public.seller_fulfilment_items') is null then
    raise exception
      'The public.seller_fulfilments and public.seller_fulfilment_items tables are required.';
  end if;

  if exists (
    select 1
    from public.seller_fulfilments
    group by order_id, seller_id
    having count(*) > 1
  ) then
    raise exception
      'Duplicate seller fulfilments exist for an order and seller. Resolve duplicates before applying this migration.';
  end if;

  if exists (
    select 1
    from public.seller_fulfilment_items
    group by seller_fulfilment_id, order_item_id
    having count(*) > 1
  ) then
    raise exception
      'Duplicate seller fulfilment items exist. Resolve duplicates before applying this migration.';
  end if;
end
$$;

create unique index if not exists seller_fulfilments_order_seller_unique_idx
  on public.seller_fulfilments (order_id, seller_id);

create unique index if not exists seller_fulfilment_items_fulfilment_order_item_unique_idx
  on public.seller_fulfilment_items (seller_fulfilment_id, order_item_id);

commit;
