-- M6 Budget: save an expense with its split in one step, keep everyone on an expense or a
-- repayment on that trip, link expenses to the stop or booking they paid for, and put expenses
-- and repayments in the activity feed and on the Realtime channel.

-- ---------- people on an expense or repayment belong to its trip ----------
create function public.same_trip_members() returns trigger
language plpgsql set search_path = '' as $$
declare
  r jsonb := to_jsonb(new);  -- the row as json, since each table names its people differently
  v_ids uuid[] := array_remove(array[(r ->> 'paid_by')::uuid, (r ->> 'member_id')::uuid,
                                     (r ->> 'from_member')::uuid, (r ->> 'to_member')::uuid], null);
begin
  if exists (select 1 from unnest(v_ids) x where not exists (
       select 1 from public.trip_members m where m.id = x and m.trip_id = new.trip_id)) then
    raise exception 'everyone on an expense or repayment must be on the trip' using errcode = '22023';
  end if;
  if tg_table_name = 'expense_shares' and not exists (
       select 1 from public.expenses e where e.id = (r ->> 'expense_id')::uuid and e.trip_id = new.trip_id) then
    raise exception 'the share and its expense must be on the same trip' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger expenses_members before insert or update on public.expenses
  for each row execute function public.same_trip_members();
create trigger expense_shares_members before insert or update on public.expense_shares
  for each row execute function public.same_trip_members();
create trigger settlements_members before insert or update on public.settlements
  for each row execute function public.same_trip_members();

-- ---------- save an expense and its shares together ----------
-- p: {id, trip_id, description, amount, currency, fx_rate, category, date, paid_by, split_type,
--     item_id, reservation_id, shares: [{member_id, value}]}. Runs as the caller: RLS applies.
create function public.save_expense(p jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  v_id uuid := (p ->> 'id')::uuid;
  v_trip uuid := (p ->> 'trip_id')::uuid;
begin
  if not public.is_member(v_trip, 'editor') then
    raise exception 'only editors can change expenses' using errcode = '42501';
  end if;
  if exists (select 1 from public.expenses e where e.id = v_id and e.trip_id <> v_trip) then
    raise exception 'that expense belongs to another trip' using errcode = '42501';
  end if;
  insert into public.expenses (id, trip_id, description, amount, currency, fx_rate, category, date, paid_by,
                               split_type, item_id, reservation_id, updated_by)
  values (v_id, v_trip, coalesce(p ->> 'description', ''), (p ->> 'amount')::numeric, p ->> 'currency',
          (p ->> 'fx_rate')::numeric, (p ->> 'category')::public.expense_category, (p ->> 'date')::date,
          (p ->> 'paid_by')::uuid, (p ->> 'split_type')::public.split_type,
          nullif(p ->> 'item_id', '')::uuid, nullif(p ->> 'reservation_id', '')::uuid, auth.uid())
  on conflict (id) do update set
    description = excluded.description, amount = excluded.amount, currency = excluded.currency,
    fx_rate = excluded.fx_rate, category = excluded.category, date = excluded.date, paid_by = excluded.paid_by,
    split_type = excluded.split_type, item_id = excluded.item_id, reservation_id = excluded.reservation_id,
    updated_at = now(), updated_by = auth.uid();
  delete from public.expense_shares where expense_id = v_id;
  insert into public.expense_shares (expense_id, trip_id, member_id, value)
  select v_id, v_trip, (s ->> 'member_id')::uuid, (s ->> 'value')::numeric
    from jsonb_array_elements(coalesce(p -> 'shares', '[]'::jsonb)) s
   where (s ->> 'value')::numeric > 0;
  if not exists (select 1 from public.expense_shares where expense_id = v_id) then
    raise exception 'pick who shares this expense' using errcode = '22023';
  end if;
end $$;

-- ---------- activity: expenses read by their description; repayments too ----------
create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb := to_jsonb(coalesce(new, old));
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  v_trip uuid := coalesce((r ->> 'trip_id')::uuid, case when tg_table_name = 'trips' then (r ->> 'id')::uuid end);
  v_verb text := lower(tg_op);
  v_label text := coalesce(r ->> 'name', r ->> 'title', r ->> 'display_name', r ->> 'description', left(r ->> 'body', 80), '');
  v_changed text[];
begin
  if auth.uid() is null then return null; end if;            -- seeds, migrations, service jobs
  if tg_op = 'UPDATE' then
    select array_agg(k) into v_changed from jsonb_object_keys(r) k
     where k not in ('updated_at', 'updated_by') and r -> k is distinct from o -> k;
    if v_changed is null then return null; end if;
    if tg_table_name = 'items' and v_changed <@ array['day_plan_id', 'list_id', 'sort_key'] then v_verb := 'move'; end if;
  end if;
  if tg_op = 'DELETE' and not exists (select 1 from public.trips t where t.id = v_trip) then return null; end if;
  if tg_table_name = 'days' and v_label = '' then v_label := 'Day ' || ((r ->> 'day_index')::int + 1); end if;
  insert into public.activity_log (trip_id, actor_id, verb, entity, entity_id, label, detail)
  values (v_trip, auth.uid(), v_verb, tg_table_name, (r ->> 'id')::uuid, v_label,
          jsonb_strip_nulls(jsonb_build_object('fields', to_jsonb(v_changed))));
  return null;
end $$;
create trigger expenses_activity after insert or update or delete on public.expenses
  for each row execute function public.log_activity();
create trigger settlements_activity after insert or update or delete on public.settlements
  for each row execute function public.log_activity();

alter publication supabase_realtime add table public.settlements;
