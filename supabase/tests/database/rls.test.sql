-- Row-level security and the collaboration guards, on the seed (run: npx supabase test db).
-- Japan: Maya owner, Ken editor, Priya viewer. "You" is not on it.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(50);

-- whoever the next statements run as (set while still postgres, since auth.users is private)
create function pg_temp.claims(p_email text) returns text language sql as $$
  select json_build_object('sub', id::text, 'role', 'authenticated')::text from auth.users where email = p_email
$$;

\set japan '''5a368685-8938-4b47-9378-e23925aa85f3'''
\set item '''f6487741-ecd2-457b-afb2-abe5a9e40647'''
\set plan '''70940ed3-8882-435d-89fe-1117656ba419'''
\set priya_m '''e73aff01-e012-4e8b-8158-fe655ce17ec7'''
\set ken_m '''e43afa48-e112-401e-be58-f9ac5de1805a'''
\set maya_m '''e53afbdb-e212-41b1-bf58-fb3f5ee181ed'''

-- ── a non-member sees nothing of the trip, in any table ──────────────────────────────
select set_config('request.jwt.claims', pg_temp.claims('you@a2b.test'), true);
set local role authenticated;
select is_empty(format('select 1 from public.trips where id = %L', :japan), 'non-member: no trip');
select is_empty(format('select 1 from public.%I where trip_id = %L', t, :japan), 'non-member: no ' || t)
from unnest(array['trip_members','days','day_plans','items','reservations','expenses','expense_shares',
                  'settlements','checklists','checklist_items','attachments','comments','activity_log']) as t;
select throws_ok(
  format($$insert into public.items (trip_id, day_plan_id, name, sort_key) values (%L, %L, 'x', 'a0')$$, :japan, :plan),
  '42501', null, 'non-member: cannot add an item');
select throws_ok(
  format($$insert into public.comments (trip_id, author_id, body) values (%L, auth.uid(), 'hi')$$, :japan),
  '42501', null, 'non-member: cannot comment');
reset role;

-- ── a viewer reads but doesn't write; may comment ─────────────────────────────────────
select set_config('request.jwt.claims', pg_temp.claims('priya@a2b.test'), true);
set local role authenticated;
select isnt_empty(format('select 1 from public.items where trip_id = %L', :japan), 'viewer: sees items');
select is_empty(format($$update public.items set name = 'hacked' where id = %L returning 1$$, :item), 'viewer: cannot rename an item');
select is_empty(format($$update public.trips set title = 'hacked' where id = %L returning 1$$, :japan), 'viewer: cannot rename the trip');
select is_empty(format($$update public.items set notes = 'hacked', notes_ydoc = null where trip_id = %L returning 1$$, :japan), 'viewer: cannot edit stop notes');
select is_empty(format($$delete from public.items where trip_id = %L returning 1$$, :japan), 'viewer: cannot delete items');
select throws_ok(
  format($$insert into public.reservations (trip_id, type, title) values (%L, 'other', 'x')$$, :japan),
  '42501', null, 'viewer: cannot add a booking');
select is_empty(format($$update public.trip_members set role = 'editor' where id = %L returning 1$$, :priya_m), 'viewer: cannot promote herself');
select lives_ok(
  format($$insert into public.comments (trip_id, item_id, author_id, body) values (%L, %L, auth.uid(), 'Viewer comment')$$, :japan, :item),
  'viewer: can comment');
select throws_ok(
  format($$insert into public.comments (trip_id, author_id, body) values (%L, %L, 'spoofed')$$, :japan,
         (select user_id from public.trip_members where id = :ken_m)),
  '42501', null, 'viewer: cannot comment as someone else');
select throws_ok(format($$select public.set_trip_sharing(%L, true)$$, :japan), '42501', null, 'viewer: cannot share');
select throws_ok(format($$select public.transfer_ownership(%L, %L)$$, :japan, :priya_m), '42501', null, 'viewer: cannot take ownership');
reset role;

-- ── an editor edits the plan but not people, sharing or ownership ─────────────────────
select set_config('request.jwt.claims', pg_temp.claims('ken@a2b.test'), true);
set local role authenticated;
select isnt_empty(format($$update public.items set name = 'Narita T1' where id = %L returning 1$$, :item), 'editor: can rename an item');
select is_empty(format($$update public.trip_members set role = 'editor' where id = %L returning 1$$, :priya_m), 'editor: cannot change roles');
select is_empty(format($$delete from public.trip_members where id = %L returning 1$$, :priya_m), 'editor: cannot remove people');
select throws_ok(format($$update public.trips set visibility = 'link' where id = %L$$, :japan), '42501', null, 'editor: cannot open a share link by hand');
select throws_ok(format($$select public.set_trip_sharing(%L, true)$$, :japan), '42501', null, 'editor: cannot share');
select throws_ok(format($$select public.transfer_ownership(%L, %L)$$, :japan, :ken_m), '42501', null, 'editor: cannot take ownership');
select is_empty(
  format($$delete from public.comments where trip_id = %L and body = 'Viewer comment' returning 1$$, :japan),
  'editor: cannot delete someone else''s comment');
reset role;

-- ── the owner manages people; ownership only moves through transfer_ownership ─────────
select set_config('request.jwt.claims', pg_temp.claims('maya@a2b.test'), true);
set local role authenticated;
select isnt_empty(
  format($$select 1 from public.activity_log where trip_id = %L and entity = 'items' and verb = 'update' and label = 'Narita T1'$$, :japan),
  'activity: Ken''s rename is logged');
select isnt_empty(format($$update public.trip_members set role = 'editor' where id = %L returning 1$$, :priya_m), 'owner: can change a role');
select throws_ok(format($$update public.trip_members set role = 'owner' where id = %L$$, :ken_m), '42501', null, 'owner: no second owner by hand');
select throws_ok(format($$update public.trip_members set role = 'editor' where id = %L$$, :maya_m), '42501', null, 'owner: cannot demote herself by hand');
select throws_ok(format($$select public.leave_trip(%L)$$, :japan), '42501', null, 'owner: must hand over before leaving');
select isnt_empty(
  format($$delete from public.comments where trip_id = %L and body = 'Viewer comment' returning 1$$, :japan),
  'owner: can delete any comment');
select set_config('test.token', public.set_trip_sharing(:japan, true), true);
select ok(length(current_setting('test.token')) >= 20, 'owner: sharing gives a long token');
select lives_ok(format($$select public.transfer_ownership(%L, %L)$$, :japan, :ken_m), 'owner: can hand the trip over');
select results_eq(
  format($$select m.role::text from public.trip_members m where m.id in (%L, %L) order by m.id = %L desc$$, :ken_m, :maya_m, :ken_m),
  array['owner', 'editor'], 'transfer: Ken owner, Maya editor');
select is((select owner_id from public.trips where id = :japan), (select user_id from public.trip_members where id = :ken_m), 'transfer: trips.owner_id follows');
reset role;

-- ── signed out: nothing, except a live share link (redacted) ──────────────────────────
set local role anon;
select is_empty('select 1 from public.trips', 'anon: no trips');
select is_empty('select 1 from public.items', 'anon: no items');
select is(public.get_shared_trip('not-a-token'), null, 'anon: unknown share token gives nothing');
select isnt(public.get_shared_trip(current_setting('test.token')), null, 'anon: a live share token gives the trip');
select is(
  (select count(*)::int from jsonb_array_elements(public.get_shared_trip(current_setting('test.token')) -> 'reservations') r
   where nullif(r ->> 'confirmation_no', '') is not null),
  0, 'anon: shared trip hides confirmation numbers');
select is(public.invite_preview('not-a-token'), null, 'anon: unknown invite gives nothing');
reset role;

select * from finish();
rollback;
