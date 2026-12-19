begin;

create table if not exists public.product_varieties (
  variety text primary key check (length(btrim(variety)) between 1 and 80),
  created_at timestamptz not null default now()
);

alter table public.product_varieties enable row level security;
revoke all on public.product_varieties from public, anon;
grant select on public.product_varieties to authenticated;

drop policy if exists product_varieties_admin_read on public.product_varieties;
create policy product_varieties_admin_read
  on public.product_varieties for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

insert into public.product_varieties (variety)
values ('Saree'), ('Suit')
on conflict (variety) do nothing;

commit;
