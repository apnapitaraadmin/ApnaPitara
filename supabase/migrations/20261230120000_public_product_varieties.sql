begin;

revoke all on public.product_varieties from public, anon, authenticated;
grant select on public.product_varieties to anon, authenticated;

drop policy if exists product_varieties_admin_read on public.product_varieties;
drop policy if exists product_varieties_public_read on public.product_varieties;
create policy product_varieties_public_read
  on public.product_varieties for select to anon, authenticated
  using (true);

commit;
