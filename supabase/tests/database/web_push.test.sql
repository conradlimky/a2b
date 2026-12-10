-- M21 (D96): web push subscriptions. People see and delete only their own; writes go through
-- save_push_subscription (a browser moves to whoever saved it last); pushed_at is the server's.
begin;
set local search_path = public, extensions;
select plan(11);

create function pg_temp.claims(p_email text) returns text language sql as $$
  select json_build_object('sub', id::text, 'role', 'authenticated')::text from auth.users where email = p_email
$$;

select set_config('request.jwt.claims', pg_temp.claims('maya@a2b.test'), true);
set local role authenticated;
select lives_ok($$select public.save_push_subscription('https://push.example/maya-phone', repeat('p', 40), repeat('a', 16), 'Firefox')$$,
  'a signed-in person saves their browser');
select lives_ok($$select public.save_push_subscription('https://push.example/maya-phone', repeat('q', 40), repeat('b', 16))$$,
  'saving again updates the keys');
select is((select p256dh from public.push_subscriptions where endpoint = 'https://push.example/maya-phone'), repeat('q', 40), 'one row, new keys');
select throws_ok($$select public.save_push_subscription('http://push.example/plain', repeat('p', 40), repeat('a', 16))$$,
  '23514', null, 'only https push services');
select throws_ok($$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (auth.uid(), 'https://push.example/x', repeat('p', 40), repeat('a', 16))$$,
  '42501', null, 'no direct inserts');
select throws_ok($$update public.notifications set pushed_at = now()$$, '42501', null, 'pushed_at is the server''s');
reset role;

select set_config('request.jwt.claims', pg_temp.claims('ken@a2b.test'), true);
set local role authenticated;
select is((select count(*)::int from public.push_subscriptions), 0, 'Ken sees none of Maya''s');
select is_empty($$delete from public.push_subscriptions where endpoint = 'https://push.example/maya-phone' returning id$$, 'nor deletes them');
select lives_ok($$select public.save_push_subscription('https://push.example/maya-phone', repeat('k', 40), repeat('k', 16))$$,
  'the same browser signed in as Ken');
select is((select count(*)::int from public.push_subscriptions), 1, 'now it is Ken''s');
reset role;
set local role anon;
select throws_ok($$select public.save_push_subscription('https://push.example/anon', repeat('p', 40), repeat('a', 16))$$,
  '42501', null, 'signed out: refused');
reset role;

select * from finish();
rollback;
