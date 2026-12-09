-- Budget writes: who may save expenses and repayments, and that everyone on them is on the trip.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(9);

create function pg_temp.claims(p_email text) returns text language sql as $$
  select json_build_object('sub', id::text, 'role', 'authenticated')::text from auth.users where email = p_email
$$;
-- an expense payload for the Japan trip, split equally between the given members
create function pg_temp.expense(p_id uuid, p_paid uuid, p_shares uuid[]) returns jsonb language sql as $$
  select jsonb_build_object('id', p_id, 'trip_id', '5a368685-8938-4b47-9378-e23925aa85f3', 'description', 'Taxi to Narita',
    'amount', 9000, 'currency', 'JPY', 'fx_rate', 1, 'category', 'transport', 'date', '2027-04-07', 'paid_by', p_paid,
    'split_type', 'equal', 'item_id', null, 'reservation_id', null,
    'shares', (select jsonb_agg(jsonb_build_object('member_id', m, 'value', 1)) from unnest(p_shares) m))
$$;

\set japan '''5a368685-8938-4b47-9378-e23925aa85f3'''
\set maya_m '''e53afbdb-e212-41b1-bf58-fb3f5ee181ed'''
\set ken_m '''e43afa48-e112-401e-be58-f9ac5de1805a'''
\set priya_m '''e73aff01-e012-4e8b-8158-fe655ce17ec7'''
\set you_m '''714fc7c2-745a-408c-8c5f-d4f69a855eb8'''
select set_config('test.seoul_expense', (select id::text from public.expenses where trip_id <> :japan limit 1), true);
select set_config('test.new', gen_random_uuid()::text, true);

select set_config('request.jwt.claims', pg_temp.claims('priya@a2b.test'), true);
set local role authenticated;
select throws_ok(format('select public.save_expense(%L)', pg_temp.expense(current_setting('test.new')::uuid, :priya_m, array[:maya_m, :priya_m]::uuid[])),
  '42501', null, 'viewer: cannot add an expense');
select throws_ok(format($$insert into public.settlements (trip_id, from_member, to_member, amount, currency) values (%L, %L, %L, 100, 'JPY')$$, :japan, :priya_m, :maya_m),
  '42501', null, 'viewer: cannot record a repayment');
reset role;

select set_config('request.jwt.claims', pg_temp.claims('ken@a2b.test'), true);
set local role authenticated;
select lives_ok(format('select public.save_expense(%L)', pg_temp.expense(current_setting('test.new')::uuid, :ken_m, array[:maya_m, :ken_m, :priya_m]::uuid[])),
  'editor: adds an expense with its split');
select is((select count(*)::int from public.expense_shares where expense_id = current_setting('test.new')::uuid), 3, 'the split is saved with it');
select lives_ok(format('select public.save_expense(%L)', pg_temp.expense(current_setting('test.new')::uuid, :ken_m, array[:ken_m]::uuid[])),
  'editor: saving again replaces the split');
select is((select count(*)::int from public.expense_shares where expense_id = current_setting('test.new')::uuid), 1, 'old shares are gone');
select throws_ok(format('select public.save_expense(%L)', pg_temp.expense(gen_random_uuid(), :you_m, array[:ken_m]::uuid[])),
  '22023', null, 'someone from another trip cannot pay');
select throws_ok(format($$insert into public.settlements (trip_id, from_member, to_member, amount, currency) values (%L, %L, %L, 100, 'JPY')$$, :japan, :ken_m, :you_m),
  '22023', null, 'a repayment to someone from another trip is refused');
select throws_ok(format('select public.save_expense(%L)', pg_temp.expense(current_setting('test.seoul_expense')::uuid, :ken_m, array[:ken_m]::uuid[])),
  '42501', null, 'an expense id from a trip Ken is not on cannot be taken over');
reset role;

select * from finish();
rollback;
