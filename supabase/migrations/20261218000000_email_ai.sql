-- M9: email import (inbound addresses, received emails, needs-review bookings) and the AI rate limit.

-- ---------- import addresses: one per person, readable only by its owner ----------
create table public.inbound_addresses (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  created_at timestamptz not null default now()
);
alter table public.inbound_addresses enable row level security;
create policy inbound_addresses_self on public.inbound_addresses for select to authenticated
  using (user_id = auth.uid());

-- the caller's token, made on first use
create or replace function public.my_inbound_token() returns text
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.inbound_addresses (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  select token into v from public.inbound_addresses where user_id = auth.uid();
  return v;
end $$;
revoke all on function public.my_inbound_token() from public, anon;
grant execute on function public.my_inbound_token() to authenticated;

-- ---------- emails received at an import address (written by the webhook with the secret key) ----------
create table public.inbound_emails (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  received_at timestamptz not null default now(),
  from_address text not null default '',
  subject text not null default '',
  raw_text text not null default '',
  parse_status text not null default 'received'
    check (parse_status in ('received', 'parsed', 'no_booking', 'no_trip', 'failed')),
  parsed jsonb not null default '[]',
  trip_id uuid references public.trips (id) on delete set null
);
create index inbound_emails_user on public.inbound_emails (user_id, received_at desc);
alter table public.inbound_emails enable row level security;
create policy inbound_emails_own_read on public.inbound_emails for select to authenticated
  using (user_id = auth.uid());
create policy inbound_emails_own_delete on public.inbound_emails for delete to authenticated
  using (user_id = auth.uid());

alter table public.reservations
  add column source_email_id uuid references public.inbound_emails (id) on delete set null;

-- ---------- rate limits: token buckets per person (D13) ----------
create table public.rate_limits (
  user_id uuid not null references auth.users (id) on delete cascade,
  bucket text not null,
  tokens double precision not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, bucket)
);
alter table public.rate_limits enable row level security; -- no policies: only take_token touches it

-- Takes one token from the caller's bucket. Sizes live here so callers can't choose their own.
-- Returns {ok, remaining, retry_after} (seconds until the next token when empty).
create or replace function public.take_token(p_bucket text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_capacity double precision;
  v_per_sec double precision;
  v_tokens double precision;
  v_at timestamptz;
  v_now timestamptz := clock_timestamp();
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  case p_bucket
    when 'ai' then v_capacity := 10; v_per_sec := 1.0 / 30;
    else raise exception 'unknown bucket %', p_bucket using errcode = '22023';
  end case;
  insert into public.rate_limits (user_id, bucket, tokens, updated_at)
    values (auth.uid(), p_bucket, v_capacity, v_now)
    on conflict (user_id, bucket) do nothing;
  select tokens, updated_at into v_tokens, v_at
    from public.rate_limits where user_id = auth.uid() and bucket = p_bucket for update;
  v_tokens := least(v_capacity, v_tokens + extract(epoch from (v_now - v_at)) * v_per_sec);
  if v_tokens < 1 then
    update public.rate_limits set tokens = v_tokens, updated_at = v_now
      where user_id = auth.uid() and bucket = p_bucket;
    return jsonb_build_object('ok', false, 'remaining', 0, 'retry_after', ceil((1 - v_tokens) / v_per_sec));
  end if;
  update public.rate_limits set tokens = v_tokens - 1, updated_at = v_now
    where user_id = auth.uid() and bucket = p_bucket;
  return jsonb_build_object('ok', true, 'remaining', floor(v_tokens - 1), 'retry_after', 0);
end $$;
revoke all on function public.take_token(text) from public, anon;
grant execute on function public.take_token(text) to authenticated;
