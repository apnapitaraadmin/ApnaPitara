begin;

create or replace function public.admin_create_product(
  p_seller_id uuid,
  p_product_name text,
  p_variety text,
  p_description text,
  p_variants jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product_id uuid;
  v_product_code text;
  v_seller_code text;
  v_variant jsonb;
  v_colour text;
  v_size text;
  v_quantity integer;
  v_mrp numeric;
  v_selling_price numeric;
  v_variant_id uuid;
  v_sku text;
  v_product_number text;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if length(btrim(p_product_name)) not between 2 and 160
     or length(btrim(p_variety)) not between 1 and 80
     or length(coalesce(p_description, '')) > 5000
     or jsonb_typeof(p_variants) <> 'array'
     or jsonb_array_length(p_variants) not between 1 and 100 then
    raise exception 'Invalid product fields or variants.' using errcode = '22023';
  end if;

  select s.seller_code into v_seller_code
  from public.sellers s
  where s.id = p_seller_id and lower(s.status) = 'active';
  if v_seller_code is null then
    raise exception 'Select an active seller.' using errcode = '23514';
  end if;

  v_product_code := 'PRD-' ||
    lpad(nextval('public.apna_pitara_product_code_seq')::text, 6, '0');
  v_product_number := split_part(v_product_code, '-', 2);

  insert into public.products (
    product_code, seller_id, product_name, variety, description, status
  )
  values (
    v_product_code, p_seller_id, btrim(p_product_name), btrim(p_variety),
    nullif(btrim(coalesce(p_description, '')), ''), 'draft'
  )
  returning id into v_product_id;

  for v_variant in select value from jsonb_array_elements(p_variants)
  loop
    v_colour := btrim(v_variant ->> 'colour');
    v_size := nullif(btrim(coalesce(v_variant ->> 'size', '')), '');
    v_quantity := (v_variant ->> 'quantity')::integer;
    v_mrp := (v_variant ->> 'mrp')::numeric;
    v_selling_price := (v_variant ->> 'selling_price')::numeric;
    if length(v_colour) not between 1 and 60
       or coalesce(length(v_size), 0) > 40
       or v_quantity < 1 or v_quantity > 999
       or v_mrp < 100 or v_mrp > 50000 or v_mrp <> trunc(v_mrp)
       or v_selling_price < 100 or v_selling_price > 50000
       or v_selling_price <> trunc(v_selling_price)
       or v_selling_price > v_mrp then
      raise exception 'Invalid product variant values.' using errcode = '22023';
    end if;

    v_sku := 'AP-' ||
      regexp_replace(regexp_replace(upper(v_seller_code), '^AP-', ''), '[^A-Z0-9]+', '-', 'g') || '-' ||
      v_product_number || '-' ||
      left(regexp_replace(upper(v_colour), '[^A-Z0-9]+', '', 'g'), 8) || '-' ||
      coalesce(left(regexp_replace(upper(v_size), '[^A-Z0-9]+', '', 'g'), 8), 'NA');

    insert into public.product_variants (
      product_id, sku, colour, size, quantity, mrp, selling_price
    )
    values (
      v_product_id, v_sku, v_colour, v_size, v_quantity, v_mrp, v_selling_price
    )
    returning id into v_variant_id;

    if v_quantity > 0 then
      insert into public.stock_movements (
        variant_id, movement_type, quantity_change,
        previous_quantity, new_quantity, remarks
      )
      values (
        v_variant_id, 'stock_added', v_quantity, 0, v_quantity,
        'Opening stock at product creation'
      );
    end if;
  end loop;

  return v_product_id;
end
$$;

create or replace function public.admin_update_product(
  p_product_id uuid,
  p_seller_id uuid,
  p_product_name text,
  p_variety text,
  p_description text,
  p_status text,
  p_variants jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products%rowtype;
  v_seller_code text;
  v_variant jsonb;
  v_variant_id uuid;
  v_colour text;
  v_size text;
  v_quantity integer;
  v_old_quantity integer;
  v_mrp numeric;
  v_selling_price numeric;
  v_sku text;
  v_match_count integer;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  select * into v_product from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found.' using errcode = 'P0002';
  end if;
  if length(btrim(p_product_name)) not between 2 and 160
     or length(btrim(p_variety)) not between 1 and 80
     or length(coalesce(p_description, '')) > 5000
     or p_status not in ('draft', 'published', 'archived')
     or jsonb_typeof(p_variants) <> 'array'
     or jsonb_array_length(p_variants) not between 1 and 100 then
    raise exception 'Invalid product fields or variants.' using errcode = '22023';
  end if;

  if p_seller_id <> v_product.seller_id then
    select s.seller_code into v_seller_code
    from public.sellers s
    where s.id = p_seller_id and lower(s.status) = 'active';
    if v_seller_code is null then
      raise exception 'Select an active seller.' using errcode = '23514';
    end if;
  else
    select s.seller_code into v_seller_code
    from public.sellers s where s.id = p_seller_id;
  end if;
  if p_status = 'published' and not exists (
    select 1 from public.sellers s
    where s.id = p_seller_id and lower(s.status) = 'active'
  ) then
    raise exception 'Only products assigned to an active seller can be published.'
      using errcode = '23514';
  end if;

  update public.products
  set seller_id = p_seller_id,
      product_name = btrim(p_product_name),
      variety = btrim(p_variety),
      description = nullif(btrim(coalesce(p_description, '')), ''),
      status = p_status,
      updated_at = now()
  where id = p_product_id;

  for v_variant in select value from jsonb_array_elements(p_variants)
  loop
    v_colour := btrim(v_variant ->> 'colour');
    v_size := nullif(btrim(coalesce(v_variant ->> 'size', '')), '');
    v_quantity := (v_variant ->> 'quantity')::integer;
    v_mrp := (v_variant ->> 'mrp')::numeric;
    v_selling_price := (v_variant ->> 'selling_price')::numeric;
    if length(v_colour) not between 1 and 60
       or coalesce(length(v_size), 0) > 40
       or v_quantity < 1 or v_quantity > 999
       or v_mrp < 100 or v_mrp > 50000 or v_mrp <> trunc(v_mrp)
       or v_selling_price < 100 or v_selling_price > 50000
       or v_selling_price <> trunc(v_selling_price)
       or v_selling_price > v_mrp then
      raise exception 'Invalid product variant values.' using errcode = '22023';
    end if;

    if nullif(v_variant ->> 'id', '') is not null then
      v_variant_id := (v_variant ->> 'id')::uuid;
      select count(*) into v_match_count
      from public.product_variants
      where id = v_variant_id and product_id = p_product_id;
      if v_match_count = 0 then
        raise exception 'Variant does not belong to this product.' using errcode = '22023';
      end if;
      select quantity into v_old_quantity
      from public.product_variants where id = v_variant_id for update;
      update public.product_variants
      set colour = v_colour,
          size = v_size,
          quantity = v_quantity,
          mrp = v_mrp,
          selling_price = v_selling_price,
          updated_at = now()
      where id = v_variant_id;
    else
      v_sku := 'AP-' ||
        regexp_replace(regexp_replace(upper(v_seller_code), '^AP-', ''), '[^A-Z0-9]+', '-', 'g') || '-' ||
        split_part(v_product.product_code, '-', 2) || '-' ||
        left(regexp_replace(upper(v_colour), '[^A-Z0-9]+', '', 'g'), 8) || '-' ||
        coalesce(left(regexp_replace(upper(v_size), '[^A-Z0-9]+', '', 'g'), 8), 'NA');
      insert into public.product_variants (
        product_id, sku, colour, size, quantity, mrp, selling_price
      )
      values (
        p_product_id, v_sku, v_colour, v_size, v_quantity, v_mrp,
        v_selling_price
      )
      returning id into v_variant_id;
      v_old_quantity := 0;
    end if;

    if v_old_quantity <> v_quantity then
      insert into public.stock_movements (
        variant_id, movement_type, quantity_change,
        previous_quantity, new_quantity, remarks
      )
      values (
        v_variant_id,
        case when v_quantity > v_old_quantity then 'stock_added' else 'stock_deducted' end,
        v_quantity - v_old_quantity, v_old_quantity, v_quantity,
        coalesce(nullif(btrim(v_variant ->> 'remarks'), ''), 'Stock updated from product management')
      );
    end if;
  end loop;

  if p_status = 'published' and (
    not exists (select 1 from public.product_media m where m.product_id = p_product_id and m.media_type = 'image')
    or not exists (select 1 from public.product_variants v where v.product_id = p_product_id)
  ) then
    raise exception 'Publishing requires at least one product image and one variant.'
      using errcode = '23514';
  end if;

  return p_product_id;
end
$$;

create or replace function public.admin_update_variant_stock(
  p_product_id uuid,
  p_variant_id uuid,
  p_new_quantity integer,
  p_remarks text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_previous_quantity integer;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if p_new_quantity < 0 or length(coalesce(p_remarks, '')) > 500 then
    raise exception 'Invalid stock quantity or remarks.' using errcode = '22023';
  end if;
  select quantity into v_previous_quantity
  from public.product_variants
  where id = p_variant_id and product_id = p_product_id
  for update;
  if not found then
    raise exception 'Variant not found.' using errcode = 'P0002';
  end if;
  update public.product_variants
  set quantity = p_new_quantity,
      updated_at = now()
  where id = p_variant_id;
  if v_previous_quantity <> p_new_quantity then
    insert into public.stock_movements (
      variant_id, movement_type, quantity_change,
      previous_quantity, new_quantity, remarks
    )
    values (
      p_variant_id,
      case when p_new_quantity > v_previous_quantity then 'stock_added' else 'stock_deducted' end,
      p_new_quantity - v_previous_quantity,
      v_previous_quantity,
      p_new_quantity,
      nullif(btrim(coalesce(p_remarks, '')), '')
    );
  end if;
end
$$;

commit;
