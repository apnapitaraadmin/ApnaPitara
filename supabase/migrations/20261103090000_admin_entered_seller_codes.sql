begin;

do $$
begin
  if exists (
    with normalized as (
      select
        case
          when seller_code ~ '^SEL[0-9]+$'
            then 'AP-SELL-' || lpad(substring(seller_code from '^SEL([0-9]+)$'), 3, '0')
          else seller_code
        end as seller_code
      from public.sellers
    )
    select seller_code
    from normalized
    group by seller_code
    having seller_code is not null and count(*) > 1
  ) then
    raise exception
      'Seller ID migration stopped: legacy seller IDs conflict with existing AP-SELL IDs.';
  end if;
end
$$;

drop trigger if exists sellers_assign_seller_code on public.sellers;
drop trigger if exists sellers_keep_seller_code on public.sellers;
drop function if exists public.assign_seller_code();

update public.sellers
set seller_code =
  'AP-SELL-' || lpad(substring(seller_code from '^SEL([0-9]+)$'), 3, '0')
where seller_code ~ '^SEL[0-9]+$';

create or replace function public.validate_seller_code()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.seller_code := old.seller_code;
    return new;
  end if;

  if new.seller_code is null or new.seller_code !~ '^AP-SELL-[0-9]{3,9}$' then
    raise exception 'Seller ID must use the AP-SELL- prefix followed by a number.'
      using errcode = '23514';
  end if;

  return new;
end
$$;

drop trigger if exists sellers_validate_seller_code on public.sellers;
create trigger sellers_validate_seller_code
before insert or update of seller_code on public.sellers
for each row
execute function public.validate_seller_code();

create unique index if not exists sellers_seller_code_unique_idx
  on public.sellers (seller_code);

commit;
