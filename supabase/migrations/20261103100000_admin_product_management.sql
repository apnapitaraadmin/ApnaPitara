begin;

create sequence if not exists public.apna_pitara_product_code_seq;

do $$
declare
  max_product_number bigint;
begin
  select coalesce(max(substring(product_code from '^PRD-([0-9]+)$')::bigint), 0)
    into max_product_number
    from public.products
    where product_code ~ '^PRD-[0-9]+$';

  perform setval(
    'public.apna_pitara_product_code_seq',
    greatest(max_product_number, 1),
    max_product_number > 0
  );
end
$$;

create unique index if not exists products_product_code_unique_idx
  on public.products (product_code);
create unique index if not exists product_variants_sku_unique_idx
  on public.product_variants (sku);
create unique index if not exists product_variants_product_colour_size_unique_idx
  on public.product_variants (product_id, lower(colour), lower(size));
create unique index if not exists product_media_one_video_per_product_idx
  on public.product_media (product_id)
  where media_type = 'video';
create index if not exists product_media_product_display_order_idx
  on public.product_media (product_id, display_order);

alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_media enable row level security;
alter table public.stock_movements enable row level security;

do $$
declare
  target_table text;
  existing_policy record;
begin
  foreach target_table in array array[
    'products', 'product_variants', 'product_media', 'stock_movements'
  ]
  loop
    for existing_policy in
      select policyname
      from pg_policies
      where schemaname = 'public'
        and tablename = target_table
    loop
      execute format(
        'drop policy %I on public.%I',
        existing_policy.policyname,
        target_table
      );
    end loop;
  end loop;
end
$$;

grant select on public.products, public.product_variants, public.product_media
  to anon, authenticated;
grant insert, update, delete on public.products, public.product_variants,
  public.product_media, public.stock_movements to authenticated;

create policy products_admin_all
  on public.products for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy products_public_published
  on public.products for select to anon, authenticated
  using (status = 'published');

create policy product_variants_admin_all
  on public.product_variants for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy product_variants_public_published
  on public.product_variants for select to anon, authenticated
  using (exists (
    select 1 from public.products p
    where p.id = product_variants.product_id and p.status = 'published'
  ));

create policy product_media_admin_all
  on public.product_media for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy product_media_public_published
  on public.product_media for select to anon, authenticated
  using (exists (
    select 1 from public.products p
    where p.id = product_media.product_id and p.status = 'published'
  ));

create policy stock_movements_admin_all
  on public.stock_movements for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'product-media',
  'product-media',
  false,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4']::text[]
)
on conflict (id) do nothing;

do $$
begin
  if exists (
    select 1 from storage.buckets
    where id = 'product-media' and public
  ) then
    raise exception
      'The existing product-media bucket is public. Make it private and review its existing policies before applying this migration.';
  end if;
  update storage.buckets
  set file_size_limit = 52428800,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'video/mp4']::text[]
  where id = 'product-media';
end
$$;

do $$
declare
  existing_policy record;
  policy_expression text;
begin
  for existing_policy in
    select policyname, roles, qual, with_check
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
  loop
    policy_expression :=
      coalesce(existing_policy.qual, '') || ' ' ||
      coalesce(existing_policy.with_check, '');

    if policy_expression ilike '%product-media%' then
      execute format('drop policy %I on storage.objects', existing_policy.policyname);
    elsif existing_policy.roles::text ~* '(anon|authenticated|public)'
       and (
         policy_expression not ilike '%bucket_id%'
         or policy_expression ~* 'bucket_id[[:space:]]*(<>|!=|is[[:space:]]+distinct[[:space:]]+from|not[[:space:]]+in)'
       ) then
      raise exception
        'A broad storage.objects policy (%) may grant access to product-media. Narrow or remove it, then reapply this migration.',
        existing_policy.policyname;
    end if;
  end loop;
end
$$;

drop policy if exists product_media_admin_read on storage.objects;
drop policy if exists product_media_admin_insert on storage.objects;
drop policy if exists product_media_admin_update on storage.objects;
drop policy if exists product_media_admin_delete on storage.objects;

create policy product_media_admin_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'product-media'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
create policy product_media_admin_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'product-media'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
create policy product_media_admin_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'product-media'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    bucket_id = 'product-media'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
create policy product_media_admin_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'product-media'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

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
      v_product_id, v_sku, v_colour, v_size, v_quantity, v_mrp,
      v_selling_price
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

create or replace function public.admin_set_product_status(
  p_product_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if p_status not in ('draft', 'published', 'archived') then
    raise exception 'Invalid product status.' using errcode = '22023';
  end if;
  if p_status = 'published' and (
    not exists (
      select 1 from public.products p
      join public.sellers s on s.id = p.seller_id
      where p.id = p_product_id and lower(s.status) = 'active'
    )
    or not exists (
      select 1 from public.product_media m
      where m.product_id = p_product_id and m.media_type = 'image'
    )
    or not exists (
      select 1 from public.product_variants v where v.product_id = p_product_id
    )
  ) then
    raise exception 'Publishing requires an active seller, an image, and a variant.'
      using errcode = '23514';
  end if;
  update public.products
  set status = p_status, updated_at = now()
  where id = p_product_id;
  if not found then
    raise exception 'Product not found.' using errcode = 'P0002';
  end if;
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

create or replace function public.admin_reorder_product_media(
  p_product_id uuid,
  p_media_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  select count(*) into v_count
  from public.product_media
  where product_id = p_product_id;
  if coalesce(array_length(p_media_ids, 1), 0) <> v_count
     or (select count(distinct u.media_id) from unnest(p_media_ids) as u(media_id)) <> v_count
     or exists (
       select 1
       from unnest(p_media_ids) as u(media_id)
       left join public.product_media m
         on m.id = u.media_id and m.product_id = p_product_id
       where m.id is null
     ) then
    raise exception 'Media order does not match product media.' using errcode = '22023';
  end if;
  update public.product_media m
  set display_order = ordered.ordinality - 1
  from unnest(p_media_ids) with ordinality as ordered(media_id, ordinality)
  where m.id = ordered.media_id and m.product_id = p_product_id;
end
$$;

create or replace function public.admin_add_product_media(
  p_product_id uuid,
  p_variant_id uuid,
  p_media_type text,
  p_storage_path text
)
returns table (
  id uuid,
  product_id uuid,
  variant_id uuid,
  media_type varchar,
  storage_path text,
  display_order integer,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_order integer;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  perform 1 from public.products where public.products.id = p_product_id for update;
  if not found then
    raise exception 'Product not found.' using errcode = 'P0002';
  end if;
  if p_media_type not in ('image', 'video') or length(coalesce(p_storage_path, '')) = 0 then
    raise exception 'Invalid product media.' using errcode = '22023';
  end if;
  if p_variant_id is not null and not exists (
    select 1 from public.product_variants
    where public.product_variants.id = p_variant_id
      and public.product_variants.product_id = p_product_id
  ) then
    raise exception 'Variant does not belong to this product.' using errcode = '22023';
  end if;
  if p_media_type = 'image' and (
    select count(*) from public.product_media
    where public.product_media.product_id = p_product_id
      and public.product_media.media_type = 'image'
  ) >= 10 then
    raise exception 'A product can have up to 10 images.' using errcode = '23514';
  end if;
  if p_media_type = 'video' and exists (
    select 1 from public.product_media
    where public.product_media.product_id = p_product_id
      and public.product_media.media_type = 'video'
  ) then
    raise exception 'A product can have only one video.' using errcode = '23505';
  end if;

  select coalesce(max(public.product_media.display_order), -1) + 1
    into v_display_order
    from public.product_media
    where public.product_media.product_id = p_product_id;
  return query
    insert into public.product_media as pm (
      product_id,
      variant_id,
      media_type,
      storage_path,
      display_order
    )
    values (
      p_product_id, p_variant_id, p_media_type, p_storage_path, v_display_order
    )
    returning pm.id,
      pm.product_id,
      pm.variant_id,
      pm.media_type,
      pm.storage_path,
      pm.display_order,
      pm.created_at;
end
$$;

revoke all on function public.admin_create_product(uuid, text, text, text, jsonb) from public, anon;
revoke all on function public.admin_update_product(uuid, uuid, text, text, text, text, jsonb) from public, anon;
revoke all on function public.admin_set_product_status(uuid, text) from public, anon;
revoke all on function public.admin_update_variant_stock(uuid, uuid, integer, text) from public, anon;
revoke all on function public.admin_reorder_product_media(uuid, uuid[]) from public, anon;
revoke all on function public.admin_add_product_media(uuid, uuid, text, text) from public, anon;
grant execute on function public.admin_create_product(uuid, text, text, text, jsonb) to authenticated;
grant execute on function public.admin_update_product(uuid, uuid, text, text, text, text, jsonb) to authenticated;
grant execute on function public.admin_set_product_status(uuid, text) to authenticated;
grant execute on function public.admin_update_variant_stock(uuid, uuid, integer, text) to authenticated;
grant execute on function public.admin_reorder_product_media(uuid, uuid[]) to authenticated;
grant execute on function public.admin_add_product_media(uuid, uuid, text, text) to authenticated;

commit;
