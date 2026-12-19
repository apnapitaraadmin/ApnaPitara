begin;

do $$
begin
  if to_regclass('public.products') is null
    or to_regclass('public.product_media') is null
    or to_regclass('storage.objects') is null then
    raise exception
      'The products, product_media, and storage.objects tables are required for storefront product images.';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'product_media'
      and column_name = 'storage_path'
  ) then
    raise exception
      'public.product_media.storage_path is required for storefront product images.';
  end if;
end
$$;

drop policy if exists product_media_public_published_read
  on storage.objects;

create policy product_media_public_published_read
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'product-media'
    and exists (
      select 1
      from public.product_media pm
      join public.products p on p.id = pm.product_id
      where pm.storage_path = storage.objects.name
        and pm.media_type = 'image'
        and p.status = 'published'
    )
  );

commit;
