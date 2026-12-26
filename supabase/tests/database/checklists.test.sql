-- Checklists: editors write, viewers read, and nothing crosses trips.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);

create function pg_temp.claims(p_email text) returns text language sql as $$
  select json_build_object('sub', id::text, 'role', 'authenticated')::text from auth.users where email = p_email
$$;
\set japan '''5a368685-8938-4b47-9378-e23925aa85f3'''
\set ken_m '''e43afa48-e112-401e-be58-f9ac5de1805a'''
\set you_m '''714fc7c2-745a-408c-8c5f-d4f69a855eb8'''
select set_config('test.list', (select id::text from public.checklists where trip_id = :japan limit 1), true);
select set_config('test.seoul_list', (select id::text from public.checklists where trip_id <> :japan limit 1), true);

select set_config('request.jwt.claims', pg_temp.claims('priya@a2b.test'), true);
set local role authenticated;
select ok((select count(*) from public.checklist_items where trip_id = :japan) > 0, 'viewer: reads the checklists');
select throws_ok(format($$insert into public.checklist_items (trip_id, checklist_id, text, sort_key) values (%L, %L, 'Umbrella', 'zz')$$, :japan, current_setting('test.list')),
  '42501', null, 'viewer: cannot add to a checklist');
reset role;

select set_config('request.jwt.claims', pg_temp.claims('ken@a2b.test'), true);
set local role authenticated;
select lives_ok(format($$insert into public.checklist_items (trip_id, checklist_id, text, sort_key, assignee_id, amount, currency) values (%L, %L, 'Pocket wifi', 'zz', %L, 4200, 'JPY')$$, :japan, current_setting('test.list'), :ken_m),
  'editor: adds an item with an assignee and an amount');
select throws_ok(format($$insert into public.checklist_items (trip_id, checklist_id, text, sort_key, assignee_id) values (%L, %L, 'x', 'zy', %L)$$, :japan, current_setting('test.list'), :you_m),
  '22023', null, 'editor: cannot assign someone from another trip');
select throws_ok(format($$insert into public.checklist_items (trip_id, checklist_id, text, sort_key) values (%L, %L, 'x', 'zx')$$, :japan, current_setting('test.seoul_list')),
  '22023', null, 'editor: cannot put an item on another trip''s checklist');
select throws_ok(format($$insert into public.checklist_items (trip_id, checklist_id, text, sort_key, amount) values (%L, %L, 'x', 'zw', -5)$$, :japan, current_setting('test.list')),
  '23514', null, 'amounts are never negative');
select lives_ok(format($$insert into public.checklist_items (trip_id, checklist_id, text, sort_key, done, qty, slot) values (%L, %L, 'T-shirts', 'zv', true, 3, 'A')$$, :japan, current_setting('test.list')),
  'editor: packs three of a thing into a compartment');
select throws_ok(format($$insert into public.checklist_items (trip_id, checklist_id, text, sort_key, qty) values (%L, %L, 'x', 'zu', 0)$$, :japan, current_setting('test.list')),
  '23514', null, 'quantities start at one');
select lives_ok(format($$insert into public.checklist_items (trip_id, checklist_id, text, sort_key, shop) values (%L, %L, 'x', 'zt', repeat('s', 200))$$, :japan, current_setting('test.list')),
  'editor: a shop may be named as long as a stop');
select throws_ok(format($$insert into public.checklist_items (trip_id, checklist_id, text, sort_key, shop) values (%L, %L, 'x', 'zs', repeat('s', 201))$$, :japan, current_setting('test.list')),
  '23514', null, 'a shop''s name has a limit');
reset role;

select * from finish();
rollback;
