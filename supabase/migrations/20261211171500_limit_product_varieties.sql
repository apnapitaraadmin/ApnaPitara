begin;

delete from public.product_varieties
where variety not in ('Saree', 'Suit');

insert into public.product_varieties (variety)
values ('Saree'), ('Suit')
on conflict (variety) do nothing;

drop trigger if exists products_remember_variety on public.products;
drop function if exists public.remember_product_variety();

create or replace function public.validate_product_variety()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.variety is not distinct from old.variety then
    return new;
  end if;

  new.variety := btrim(new.variety);
  if not exists (
    select 1
    from public.product_varieties variety
    where variety.variety = new.variety
  ) then
    raise exception 'Select Saree or Suit as the product variety.'
      using errcode = '22023';
  end if;

  return new;
end
$$;

drop trigger if exists products_validate_variety on public.products;
create trigger products_validate_variety
  before insert or update of variety on public.products
  for each row execute function public.validate_product_variety();

revoke all on function public.validate_product_variety() from public, anon, authenticated;

commit;
