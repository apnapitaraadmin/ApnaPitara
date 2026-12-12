begin;

alter table public.customers
  add column if not exists first_name text,
  add column if not exists last_name text;

alter table public.customer_addresses
  add column if not exists district text;

alter table public.customer_addresses
  alter column house_number drop not null;

drop policy if exists customers_self_read on public.customers;
create policy customers_self_read
  on public.customers for select to authenticated
  using (auth_user_id = (select auth.uid()));

drop policy if exists customer_addresses_self_read on public.customer_addresses;
create policy customer_addresses_self_read
  on public.customer_addresses for select to authenticated
  using (
    exists (
      select 1
      from public.customers c
      where c.id = customer_addresses.customer_id
        and c.auth_user_id = (select auth.uid())
    )
  );

create or replace function public.complete_customer_signup(
  p_first_name text,
  p_last_name text,
  p_mobile text,
  p_state text,
  p_district text,
  p_pincode text,
  p_town text,
  p_locality text
)
returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_auth_phone text;
  v_phone_confirmed_at timestamptz;
  v_customer_id uuid;
  v_customer_auth_user_id uuid;
  v_customer_mobile text;
  v_customer_status text;
  v_address_id uuid;
  v_mobile_matches integer;
begin
  if v_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = '42501';
  end if;

  select u.phone, u.phone_confirmed_at
    into v_auth_phone, v_phone_confirmed_at
    from auth.users u
    where u.id = v_user_id;

  if v_phone_confirmed_at is null
    or v_auth_phone is distinct from ('+91' || p_mobile) then
    raise exception 'A verified matching mobile number is required.'
      using errcode = '42501';
  end if;

  if p_mobile is null or p_mobile !~ '^[0-9]{10}$'
    or p_first_name is null or length(btrim(p_first_name)) not between 1 and 80
    or p_last_name is null or length(btrim(p_last_name)) not between 1 and 80
    or length(btrim(p_first_name)) + length(btrim(p_last_name)) + 1 > 160
    or p_state is null or length(btrim(p_state)) not between 1 and 120
    or p_district is null or length(btrim(p_district)) not between 1 and 120
    or p_pincode is null or p_pincode !~ '^[0-9]{6}$'
    or p_town is null or length(btrim(p_town)) not between 1 and 120
    or p_locality is null or length(btrim(p_locality)) not between 1 and 240 then
    raise exception 'Customer details are invalid.'
      using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_mobile, 0));

  select count(*)
    into v_mobile_matches
    from public.customers c
    where c.mobile_number = p_mobile;

  if v_mobile_matches > 1 then
    raise exception 'The mobile number matches multiple customer records.'
      using errcode = '23505';
  end if;

  select c.id, c.auth_user_id, c.mobile_number, c.status
    into v_customer_id, v_customer_auth_user_id, v_customer_mobile, v_customer_status
    from public.customers c
    where c.auth_user_id = v_user_id
    for update;

  if found then
    if v_customer_mobile <> p_mobile then
      raise exception 'This account is already linked to another mobile number.'
        using errcode = '23505';
    end if;
  else
    select c.id, c.auth_user_id, c.mobile_number, c.status
      into v_customer_id, v_customer_auth_user_id, v_customer_mobile, v_customer_status
      from public.customers c
      where c.mobile_number = p_mobile
      limit 1
      for update;

    if found then
      if v_customer_auth_user_id is not null and v_customer_auth_user_id <> v_user_id then
        raise exception 'This mobile number is linked to another account.'
          using errcode = '23505';
      end if;
      if v_customer_status <> 'active' then
        raise exception 'This customer account is inactive.'
          using errcode = '42501';
      end if;

      update public.customers
        set auth_user_id = v_user_id,
            first_name = btrim(p_first_name),
            last_name = btrim(p_last_name),
            full_name = btrim(p_first_name) || ' ' || btrim(p_last_name),
            updated_at = now()
        where id = v_customer_id;
    else
      insert into public.customers (
        auth_user_id,
        first_name,
        last_name,
        full_name,
        mobile_number
      )
      values (
        v_user_id,
        btrim(p_first_name),
        btrim(p_last_name),
        btrim(p_first_name) || ' ' || btrim(p_last_name),
        p_mobile
      )
      returning id into v_customer_id;
    end if;
  end if;

  if v_customer_status = 'inactive' then
    raise exception 'This customer account is inactive.'
      using errcode = '42501';
  end if;

  update public.customers
    set first_name = btrim(p_first_name),
        last_name = btrim(p_last_name),
        full_name = btrim(p_first_name) || ' ' || btrim(p_last_name),
        updated_at = now()
    where id = v_customer_id;

  select a.id
    into v_address_id
    from public.customer_addresses a
    where a.customer_id = v_customer_id and a.is_default
    limit 1
    for update;

  if found then
    update public.customer_addresses
      set recipient_name = btrim(p_first_name) || ' ' || btrim(p_last_name),
          mobile_number = p_mobile,
          house_number = null,
          street = btrim(p_locality),
          city = btrim(p_town),
          district = btrim(p_district),
          state = btrim(p_state),
          pincode = p_pincode,
          updated_at = now()
      where id = v_address_id;
  else
    insert into public.customer_addresses (
      customer_id,
      address_type,
      recipient_name,
      mobile_number,
      house_number,
      street,
      city,
      district,
      state,
      pincode,
      is_default
    )
    values (
      v_customer_id,
      'home',
      btrim(p_first_name) || ' ' || btrim(p_last_name),
      p_mobile,
      null,
      btrim(p_locality),
      btrim(p_town),
      btrim(p_district),
      btrim(p_state),
      p_pincode,
      true
    );
  end if;

  return v_customer_id;
end;
$$;

revoke all on function public.complete_customer_signup(
  text, text, text, text, text, text, text, text
) from public, anon;
grant execute on function public.complete_customer_signup(
  text, text, text, text, text, text, text, text
) to authenticated;

commit;
