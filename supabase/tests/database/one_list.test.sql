-- D60/D61: no lists, every item on a day plan, no day or trip notes, stop notes with Yjs state.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(8);

create function pg_temp.claims(p_email text) returns text language sql as $$
  select json_build_object('sub', id::text, 'role', 'authenticated')::text from auth.users where email = p_email
$$;
\set japan '''5a368685-8938-4b47-9378-e23925aa85f3'''

select hasnt_table('public', 'lists', 'no lists table');
select hasnt_column('public', 'items', 'list_id', 'items have no list_id');
select col_not_null('public', 'items', 'day_plan_id', 'every item is on a day plan');
select hasnt_column('public', 'days', 'notes', 'days have no notes');
select hasnt_column('public', 'days', 'notes_ydoc', 'days have no shared notes');
select hasnt_column('public', 'trips', 'notes', 'trips have no notes');
select has_column('public', 'items', 'notes_ydoc', 'stop notes keep Yjs state');

select set_config('request.jwt.claims', pg_temp.claims('ken@a2b.test'), true);
set local role authenticated;
select throws_ok(
  format($$insert into public.items (trip_id, name, sort_key) values (%L, 'Parked', 'a0')$$, :japan),
  '23502', null, 'editor: an item needs a day plan');
reset role;

select * from finish();
rollback;
