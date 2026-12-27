-- M16 (D91): journal photo edits. Editors change a photo's caption, stop and day, nothing else;
-- both must be on the trip; the public journal names it; not callable by signed-in users either.
begin;
set local search_path = public, extensions;
select plan(10);

create function pg_temp.claims(p_email text) returns text language sql as $$
  select json_build_object('sub', id::text, 'role', 'authenticated')::text from auth.users where email = p_email
$$;
select set_config('a2b.japan', (select id::text from public.trips where timezone = 'Asia/Tokyo' limit 1), true);
select set_config('a2b.jday', (select id::text from public.days where trip_id = current_setting('a2b.japan')::uuid order by sort_key limit 1), true);
select set_config('a2b.jday2', (select id::text from public.days where trip_id = current_setting('a2b.japan')::uuid order by sort_key offset 1 limit 1), true);
select set_config('a2b.seoul_day', (select id::text from public.days where trip_id = '5b38e009-0b96-47a3-98b2-7a05a96006e7' limit 1), true);
select set_config('a2b.jstop', (select i.id::text from public.items i join public.day_plans p on p.id = i.day_plan_id
  where p.day_id = current_setting('a2b.jday')::uuid and i.type = 'place' order by i.sort_key limit 1), true);
select set_config('a2b.seoul_stop', (select id::text from public.items where trip_id = '5b38e009-0b96-47a3-98b2-7a05a96006e7' limit 1), true);
insert into public.journal_photos (id, trip_id, day_id, storage_path, width, height)
  values ('00000000-0000-4000-8000-0000000f0001', current_setting('a2b.japan')::uuid, current_setting('a2b.jday')::uuid,
          current_setting('a2b.japan') || '/journal/00000000-0000-4000-8000-0000000f0001.jpg', 10, 10);

-- Ken edits the Japan trip
select set_config('request.jwt.claims', pg_temp.claims('ken@a2b.test'), true);
set local role authenticated;
select lives_ok(format($$update public.journal_photos set caption = 'Station bento', item_id = %L where id = '00000000-0000-4000-8000-0000000f0001'$$, current_setting('a2b.jstop')),
  'an editor sets the caption and the stop');
select throws_ok(format($$update public.journal_photos set item_id = %L where id = '00000000-0000-4000-8000-0000000f0001'$$, current_setting('a2b.seoul_stop')),
  '42501', null, 'a stop from another trip is refused');
select throws_ok($$update public.journal_photos set storage_path = 'elsewhere.jpg' where id = '00000000-0000-4000-8000-0000000f0001'$$,
  '42501', null, 'the file path cannot change');
select throws_ok(format($$update public.journal_photos set day_id = %L where id = '00000000-0000-4000-8000-0000000f0001'$$, current_setting('a2b.seoul_day')),
  '42501', null, 'a day from another trip is refused');
select lives_ok(format($$update public.journal_photos set day_id = %L where id = '00000000-0000-4000-8000-0000000f0001'$$, current_setting('a2b.jday2')),
  'an editor moves it to another day');
update public.journal_photos set day_id = current_setting('a2b.jday')::uuid where id = '00000000-0000-4000-8000-0000000f0001';
select throws_ok($$update public.journal_photos set caption = repeat('x', 501) where id = '00000000-0000-4000-8000-0000000f0001'$$,
  '23514', null, 'captions stop at 500 characters');

-- Priya only views it
reset role;
select set_config('request.jwt.claims', pg_temp.claims('priya@a2b.test'), true);
set local role authenticated;
select is_empty($$update public.journal_photos set caption = 'no' where id = '00000000-0000-4000-8000-0000000f0001' returning id$$,
  'a viewer changes nothing');
select throws_ok($$select public.public_journal('x')$$, '42501', null, 'the public journal is not callable signed in');
reset role;

select is((select caption from public.journal_photos where id = '00000000-0000-4000-8000-0000000f0001'), 'Station bento', 'the caption stuck');
-- the public journal names the stop
select set_config('request.jwt.claims', pg_temp.claims('maya@a2b.test'), true);
set local role authenticated;
select set_config('a2b.tok', public.set_journal_sharing(current_setting('a2b.japan')::uuid, true), true);
reset role;
select is((select ph ->> 'stop' from jsonb_array_elements(public.public_journal(current_setting('a2b.tok')) -> 'days' -> 0 -> 'photos') ph),
  (select name from public.items where id = current_setting('a2b.jstop')::uuid), 'the public journal says which stop');

select * from finish();
rollback;
