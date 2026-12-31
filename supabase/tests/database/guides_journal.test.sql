-- M11: guides (allow-listed public copies) and the journal (members only, public link). Run: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(24);

create function pg_temp.claims(p_email text) returns text language sql as $$
  select json_build_object('sub', id::text, 'role', 'authenticated')::text from auth.users where email = p_email
$$;
select set_config('a2b.seoul', '5b38e009-0b96-47a3-98b2-7a05a96006e7', true);
select set_config('a2b.japan', (select id::text from public.trips where timezone = 'Asia/Tokyo' limit 1), true);
select set_config('a2b.day1', (select id::text from public.days where trip_id = current_setting('a2b.seoul')::uuid order by sort_key limit 1), true);
select set_config('a2b.japan_day', (select id::text from public.days where trip_id = current_setting('a2b.japan')::uuid limit 1), true);

-- private things on the Seoul trip: a booking with a reference and its itinerary entry, a link, a cost
insert into public.reservations (id, trip_id, type, title, confirmation_no)
  values ('00000000-0000-4000-8000-00000000b001', current_setting('a2b.seoul')::uuid, 'lodging', 'Secret Hotel', 'SECRET-REF-9');
insert into public.items (trip_id, day_plan_id, name, sort_key, reservation_id, reservation_role)
  select current_setting('a2b.seoul')::uuid, p.id, 'Check in at Secret Hotel', 'zz', '00000000-0000-4000-8000-00000000b001', 'start'
    from public.day_plans p where p.day_id = current_setting('a2b.day1')::uuid and p.is_primary;
update public.items set urls = array['https://booking.example/private-link'], booking_status = 'booked'
  where trip_id = current_setting('a2b.seoul')::uuid and name = 'Incheon Airport Terminal 1';

-- ── publishing: owner only; the content is allow-listed ─────────────────────────────
select set_config('request.jwt.claims', pg_temp.claims('you@a2b.test'), true);
set local role authenticated;
select matches(public.publish_guide(current_setting('a2b.seoul')::uuid, 'Seventeen winter days'), '^winter-by-the-han-river-[0-9a-f]{6}$',
  'the owner publishes; the slug comes from the title');
select is((select day_count from public.guides where trip_id = current_setting('a2b.seoul')::uuid), 17, 'all 17 days');
select throws_ok($$select public.guide_content(current_setting('a2b.seoul')::uuid)$$, '42501', null, 'nobody signed in builds a guide directly, not even its owner');
select is(has_function_privilege('anon', 'public.set_trip_sharing(uuid, boolean)', 'execute'), false, 'signed out, sharing can''t be changed');
select is(has_function_privilege('anon', 'public.get_shared_trip(text)', 'execute'), true, 'signed out, a shared link still opens');
select is((select stop_count from public.guides where trip_id = current_setting('a2b.seoul')::uuid),
  (select count(*)::int from public.items i join public.day_plans p on p.id = i.day_plan_id
    where i.trip_id = current_setting('a2b.seoul')::uuid and p.is_primary and i.type = 'place' and i.reservation_id is null),
  'the stop count is places on the main plans, as on the trip itself');
select ok((select content::text from public.guides where trip_id = current_setting('a2b.seoul')::uuid)
  !~ '"(cost|costCurrency|urls|bookingStatus|confirmationNo|reservationId|email|members|expenses|attachments|comments|startDate|date)"',
  'no cost, link, booking, people, file, comment or date fields');
select ok((select content::text from public.guides where trip_id = current_setting('a2b.seoul')::uuid) !~ '(SECRET-REF-9|Secret Hotel|private-link|54000)',
  'no booking reference, booking entry, private link or amount');
select ok((select content::text from public.guides where trip_id = current_setting('a2b.seoul')::uuid) ~ 'Incheon Airport Terminal 1',
  'ordinary stops are in');
select is(public.publish_guide(current_setting('a2b.seoul')::uuid, 'Updated'),
  (select slug from public.guides where trip_id = current_setting('a2b.seoul')::uuid), 'republishing keeps the link');
select throws_ok($$insert into public.guides (author_id, slug, title, content) values (auth.uid(), 'forged-guide', 'x', '{}')$$,
  '42501', null, 'nobody writes guides directly');
reset role;

select set_config('request.jwt.claims', pg_temp.claims('ken@a2b.test'), true);
set local role authenticated;
select throws_ok(format($$select public.publish_guide(%L)$$, current_setting('a2b.japan')), '42501', null, 'editors cannot publish');
select throws_ok(format($$select public.publish_guide(%L)$$, current_setting('a2b.seoul')), '42501', null, 'strangers cannot publish');
reset role;

-- ── anyone can read published guides ───────────────────────────────────────────────
set local role anon;
select is((select count(*)::int from public.guides), 2, 'signed out: the demo guide and the new one');
select throws_ok($$select public.guide_content('5b38e009-0b96-47a3-98b2-7a05a96006e7')$$, '42501', null, 'the builder is not callable');
reset role;

-- ── journal: members read, editors write, days must belong to the trip ─────────────
select set_config('request.jwt.claims', pg_temp.claims('you@a2b.test'), true);
set local role authenticated;
insert into public.journal_entries (trip_id, day_id, body) values (current_setting('a2b.seoul')::uuid, current_setting('a2b.day1')::uuid, 'Landed in the snow.');
select is((select body from public.journal_entries), 'Landed in the snow.', 'the owner writes a day');
select throws_ok(format($$insert into public.journal_entries (trip_id, day_id, body) values (%L, %L, 'x')$$,
  current_setting('a2b.seoul'), current_setting('a2b.japan_day')), '42501', null, 'not with another trip''s day');
select set_config('a2b.jtoken', public.set_journal_sharing(current_setting('a2b.seoul')::uuid, true), true);
reset role;

select set_config('request.jwt.claims', pg_temp.claims('maya@a2b.test'), true);
set local role authenticated;
select is_empty('select 1 from public.journal_entries', 'others cannot read it');
select throws_ok(format($$insert into public.journal_entries (trip_id, day_id, body) values (%L, %L, 'x')$$,
  current_setting('a2b.seoul'), current_setting('a2b.day1')), '42501', null, 'others cannot write it');
select throws_ok(format($$select public.set_journal_sharing(%L, true)$$, current_setting('a2b.seoul')), '42501', null, 'only the owner shares it');
reset role;

-- ── the public journal (server only) ────────────────────────────────────────────────
select is((public.public_journal(current_setting('a2b.jtoken')) -> 'days' -> 0 ->> 'body'), 'Landed in the snow.', 'the link shows the entry');
select ok(public.public_journal(current_setting('a2b.jtoken'))::text !~ '(SECRET-REF-9|cost|private-link|email)', 'and nothing private');
set local role anon;
select throws_ok(format($$select public.public_journal(%L)$$, current_setting('a2b.jtoken')), '42501', null, 'not callable signed out (the server signs photo links)');
reset role;
select set_config('request.jwt.claims', pg_temp.claims('you@a2b.test'), true);
set local role authenticated;
select public.set_journal_sharing(current_setting('a2b.seoul')::uuid, false);
reset role;
select is(public.public_journal(current_setting('a2b.jtoken')), null, 'turning the link off ends it');

select * from finish();
rollback;
