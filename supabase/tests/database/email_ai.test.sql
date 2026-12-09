-- M9: import addresses, received emails and the AI rate limit (run: npx supabase test db).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

create function pg_temp.claims(p_email text) returns text language sql as $$
  select json_build_object('sub', id::text, 'role', 'authenticated')::text from auth.users where email = p_email
$$;
create function pg_temp.uid(p_email text) returns uuid language sql as $$
  select id from auth.users where email = p_email
$$;

-- an email already received for "You" (the webhook writes with the secret key, as postgres here)
insert into public.inbound_emails (user_id, subject, raw_text)
  values (pg_temp.uid('you@a2b.test'), 'Your e-ticket', 'Flight MU-580');
select set_config('a2b.you', pg_temp.uid('you@a2b.test')::text, true);

-- ── the owner gets a token and sees their own mail ──────────────────────────────────
select set_config('request.jwt.claims', pg_temp.claims('you@a2b.test'), true);
set local role authenticated;
select matches(public.my_inbound_token(), '^[0-9a-f]{12}$', 'my_inbound_token: twelve hex characters');
select is(public.my_inbound_token(), (select token from public.inbound_addresses), 'my_inbound_token: the same token each time');
select is((select count(*)::int from public.inbound_emails where subject = 'Your e-ticket'), 1, 'owner sees their received email');
select throws_ok($$insert into public.inbound_emails (user_id, subject) values (auth.uid(), 'forged')$$,
  '42501', null, 'people cannot write received emails themselves');
select is_empty($$update public.inbound_addresses set token = 'aaaaaaaaaaaa' returning 1$$, 'tokens cannot be set by hand');
reset role;

-- ── someone else sees neither the token nor the mail ───────────────────────────────
select set_config('request.jwt.claims', pg_temp.claims('maya@a2b.test'), true);
set local role authenticated;
select is_empty('select 1 from public.inbound_emails', 'others: no received emails');
select is_empty(format('select 1 from public.inbound_addresses where user_id = %L', current_setting('a2b.you')), 'others: no import token');
select is_empty('select 1 from public.rate_limits', 'rate limit rows are private');

-- ── the AI bucket holds 10 requests, then asks to wait ─────────────────────────────
select is((select count(*)::int from generate_series(1, 10) g where (public.take_token('ai') ->> 'ok')::boolean), 10,
  'take_token: ten requests in a burst');
select is(public.take_token('ai') ->> 'ok', 'false', 'take_token: the eleventh is refused');
select ok((public.take_token('ai') ->> 'retry_after')::int between 1 and 30, 'take_token: says how long to wait');
select throws_ok($$select public.take_token('huge')$$, '22023', null, 'take_token: callers cannot invent buckets');
reset role;

select * from finish();
rollback;
