-- M21 (D96): web push. Each browser that turns push on stores its subscription here; the server
-- (secret key) sends notifications that are not yet pushed to the subscriptions of people who
-- want that kind by push, then stamps pushed_at. Push preferences follow notif_default() for
-- channels other than inApp, so 'push' needs no change there.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- the push service URL: unguessable, one row per browser
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 20 and 200),
  auth text not null check (length(auth) between 8 and 100),
  user_agent text check (length(user_agent) <= 300),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy push_subscriptions_select on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy push_subscriptions_delete on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());
-- writes go through save_push_subscription (a browser that changes hands moves to its new user)
revoke insert, update on public.push_subscriptions from authenticated, anon;

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id <> auth.uid();
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent;
end $$;
revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

alter table public.notifications add column pushed_at timestamptz;

-- a signed-in person may ask the server to send what's pending (after a change that notifies
-- someone, or "Send a test"): a 'push' bucket keeps that cheap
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
    when 'push' then v_capacity := 20; v_per_sec := 1.0 / 3;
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
