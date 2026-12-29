begin;

create table if not exists public.customer_otp_tracking (
  mobile_number text primary key
    check (mobile_number ~ '^[6-9][0-9]{9}$'),
  otp_sent boolean not null default false,
  otp_verified boolean not null default false,
  otp_sent_at timestamptz,
  verified_at timestamptz,
  constraint customer_otp_tracking_sent_at_check
    check (not otp_sent or otp_sent_at is not null),
  constraint customer_otp_tracking_verified_at_check
    check (otp_verified = (verified_at is not null)),
  constraint customer_otp_tracking_verified_sent_check
    check (not otp_verified or otp_sent)
);

alter table public.customer_otp_tracking enable row level security;
revoke all on public.customer_otp_tracking from public, anon, authenticated;
grant select on public.customer_otp_tracking to authenticated;

drop policy if exists customer_otp_tracking_admin_read
  on public.customer_otp_tracking;
create policy customer_otp_tracking_admin_read
  on public.customer_otp_tracking for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create or replace function public.record_customer_otp_sent(p_mobile text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
  if p_mobile is null or p_mobile !~ '^[6-9][0-9]{9}$' then
    raise exception 'A valid 10-digit mobile number is required.'
      using errcode = '22023';
  end if;

  insert into public.customer_otp_tracking (
    mobile_number,
    otp_sent,
    otp_verified,
    otp_sent_at,
    verified_at
  )
  values (p_mobile, true, false, statement_timestamp(), null)
  on conflict (mobile_number) do update
    set otp_sent = true,
        otp_verified = false,
        otp_sent_at = excluded.otp_sent_at,
        verified_at = null;
end;
$$;

revoke all on function public.record_customer_otp_sent(text)
  from public, anon, authenticated;
grant execute on function public.record_customer_otp_sent(text)
  to anon, authenticated;

create or replace function public.record_customer_otp_verified(p_mobile text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_auth_phone text;
  v_phone_confirmed_at timestamptz;
begin
  if v_user_id is null
    or p_mobile is null
    or p_mobile !~ '^[6-9][0-9]{9}$' then
    raise exception 'A verified matching mobile number is required.'
      using errcode = '42501';
  end if;

  select u.phone, u.phone_confirmed_at
    into v_auth_phone, v_phone_confirmed_at
    from auth.users u
    where u.id = v_user_id;

  if v_phone_confirmed_at is null
    or v_auth_phone is distinct from ('91' || p_mobile) then
    raise exception 'A verified matching mobile number is required.'
      using errcode = '42501';
  end if;

  update public.customer_otp_tracking
    set otp_verified = true,
        verified_at = statement_timestamp()
    where mobile_number = p_mobile
      and otp_sent;

  if not found then
    raise exception 'The OTP send status could not be found.'
      using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.record_customer_otp_verified(text)
  from public, anon, authenticated;
grant execute on function public.record_customer_otp_verified(text)
  to authenticated;

commit;
