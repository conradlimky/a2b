-- M10: notifications (triggers, prefs, privacy, the "Trip starts tomorrow" digest). Run: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(13);

create function pg_temp.claims(p_email text) returns text language sql as $$
  select json_build_object('sub', id::text, 'role', 'authenticated')::text from auth.users where email = p_email
$$;
create function pg_temp.uid(p_email text) returns uuid language sql as $$
  select id from auth.users where email = p_email
$$;
-- the Japan trip: Maya owns it, Ken and Priya are on it
select set_config('a2b.japan', (select trip_id::text from public.trip_members m join public.trips t on t.id = m.trip_id
  where m.user_id = pg_temp.uid('maya@a2b.test') and m.role = 'owner' and t.timezone = 'Asia/Tokyo' limit 1), true);
select set_config('a2b.ken_user', pg_temp.uid('ken@a2b.test')::text, true);
-- comments.mentions holds trip_members ids
select set_config('a2b.ken', (select id::text from public.trip_members where trip_id = current_setting('a2b.japan')::uuid
  and user_id = pg_temp.uid('ken@a2b.test')), true);
update public.profiles set notification_prefs = '{"comment": {"inApp": false}}' where id = pg_temp.uid('priya@a2b.test');

-- ── Maya comments and mentions Ken ─────────────────────────────────────────────────
select set_config('request.jwt.claims', pg_temp.claims('maya@a2b.test'), true);
set local role authenticated;
insert into public.comments (trip_id, item_id, body, mentions)
  select current_setting('a2b.japan')::uuid, i.id, '@Ken can you book this?', array[current_setting('a2b.ken')::uuid]
    from public.items i where i.trip_id = current_setting('a2b.japan')::uuid limit 1;
select is_empty('select 1 from public.notifications', 'the author is not notified');
select throws_ok(format($$insert into public.notifications (user_id, kind) values (%L, 'mention')$$, current_setting('a2b.ken_user')),
  '42501', null, 'nobody writes notifications directly');
reset role;

select set_config('request.jwt.claims', pg_temp.claims('ken@a2b.test'), true);
set local role authenticated;
select is((select kind from public.notifications), 'mention', 'Ken: mentioned');
select is((select payload ->> 'actor' from public.notifications), 'Maya', 'Ken: says who');
select throws_ok($$update public.notifications set kind = 'joined'$$, '42501', null, 'only read_at can change');
update public.notifications set read_at = now();
select isnt((select read_at from public.notifications), null, 'Ken marks it read');
reset role;

select set_config('request.jwt.claims', pg_temp.claims('priya@a2b.test'), true);
set local role authenticated;
select is_empty('select 1 from public.notifications', 'Priya turned comment notifications off');
reset role;
select set_config('request.jwt.claims', pg_temp.claims('you@a2b.test'), true);
set local role authenticated;
select is_empty('select 1 from public.notifications', 'not on the trip: nothing');
reset role;

-- ── "Trip starts tomorrow": due from midnight the day before, in the trip's zone; once ──────
select is(public.notify_trips_starting('2026-12-24 14:30+00', pg_temp.uid('you@a2b.test')), 0, 'Seoul trip: 24 Dec 23:30 KST is too early');
select is(public.notify_trips_starting('2026-12-24 15:30+00', pg_temp.uid('you@a2b.test')), 1, 'Seoul trip: due at 00:30 KST on 25 Dec');
select public.notify_trips_starting('2026-12-25 09:00+00', pg_temp.uid('you@a2b.test'));
select is((select count(*)::int from public.notifications where user_id = pg_temp.uid('you@a2b.test') and kind = 'trip_soon'), 1,
  'one reminder per trip start, however often it runs');
select is((select payload ->> 'date' from public.notifications where user_id = pg_temp.uid('you@a2b.test') and kind = 'trip_soon'),
  '2026-12-26', 'the reminder names the start date');
select set_config('request.jwt.claims', pg_temp.claims('you@a2b.test'), true);
set local role authenticated;
select throws_ok($$select public.notify_trips_starting(now(), null)$$, '42501', null, 'people cannot run the digest for everyone');
reset role;

select * from finish();
rollback;
