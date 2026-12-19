begin;

create sequence if not exists public.apna_pitara_seller_code_seq;

do $$
declare
  max_seller_number bigint;
begin
  select coalesce(
    max(substring(seller_code from '^SEL([0-9]+)$')::bigint),
    0
  )
  into max_seller_number
  from public.sellers;

  perform setval(
    'public.apna_pitara_seller_code_seq',
    greatest(max_seller_number, 1),
    max_seller_number > 0
  );
end
$$;

create or replace function public.assign_seller_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.seller_code := old.seller_code;
    return new;
  end if;

  new.seller_code :=
    'SEL' || lpad(nextval('public.apna_pitara_seller_code_seq')::text, 3, '0');

  return new;
end
$$;

drop trigger if exists sellers_assign_seller_code on public.sellers;
create trigger sellers_assign_seller_code
before insert on public.sellers
for each row
execute function public.assign_seller_code();

drop trigger if exists sellers_keep_seller_code on public.sellers;
create trigger sellers_keep_seller_code
before update of seller_code on public.sellers
for each row
execute function public.assign_seller_code();

create unique index if not exists sellers_seller_code_unique_idx
  on public.sellers (seller_code);

create unique index if not exists sellers_email_unique_idx
  on public.sellers (lower(email))
  where email is not null;

create unique index if not exists sellers_mobile_number_unique_idx
  on public.sellers (regexp_replace(mobile_number, '[^0-9]', '', 'g'))
  where mobile_number is not null;

alter table public.sellers enable row level security;
revoke all on table public.sellers from public, anon;
grant select, insert, update on table public.sellers to authenticated;

do $$
declare
  existing_policy record;
begin
  for existing_policy in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'sellers'
  loop
    execute format(
      'drop policy %I on public.sellers',
      existing_policy.policyname
    );
  end loop;
end
$$;

create policy sellers_admin_all
  on public.sellers
  for all
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create or replace function public.require_active_seller_for_product()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.seller_id is not null and not exists (
    select 1
    from public.sellers as seller
    where seller.id::text = new.seller_id::text
      and lower(seller.status::text) = 'active'
  ) then
    raise exception 'New products must be assigned to an active seller.'
      using errcode = '23514';
  end if;

  return new;
end
$$;

drop trigger if exists products_require_active_seller on public.products;
create trigger products_require_active_seller
before insert or update of seller_id on public.products
for each row
execute function public.require_active_seller_for_product();

commit;
