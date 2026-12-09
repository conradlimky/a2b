-- D60: the itinerary is the only list. D61: no day notes or trip notes; stop notes get Yjs state.
-- Run scripts/export-notes.ts before applying this to a database whose notes matter (D61).

-- ---------- 1. list items move to the end of Plan A on the trip's last day ----------
with last_plan as (
  select distinct on (d.trip_id) d.trip_id, p.id as plan_id
    from public.days d join public.day_plans p on p.day_id = d.id and p.is_primary
   order by d.trip_id, d.day_index desc, d.sort_key desc
), tail as (
  select lp.trip_id, lp.plan_id,
         coalesce((select max(i.sort_key) from public.items i where i.day_plan_id = lp.plan_id), 'a0') as last_key
    from last_plan lp
), moving as (
  select i.id, t.plan_id, t.last_key,
         row_number() over (partition by i.trip_id order by l.sort_key, i.sort_key) as n
    from public.items i
    join public.lists l on l.id = i.list_id
    join tail t on t.trip_id = i.trip_id
   where i.list_id is not null
)
-- keys stay valid fractional-index keys: the last key + "V" + a zero-padded counter ending in "1"
update public.items i
   set day_plan_id = m.plan_id, list_id = null,
       sort_key = m.last_key || 'V' || lpad(m.n::text, 5, '0') || '1'
  from moving m
 where i.id = m.id;

-- a trip with no days at all keeps nothing it could show: its list items go
delete from public.items where list_id is not null;

-- ---------- 2. drop lists ----------
drop index if exists public.items_list_order;
alter table public.items drop column list_id;          -- drops the day_plan_id XOR list_id check with it
alter table public.items alter column day_plan_id set not null;
drop table public.lists;

-- ---------- 3. notes: day and trip notes go, stop notes get shared (Yjs) state ----------
alter table public.days drop column notes_ydoc;
alter table public.days drop column notes;
alter table public.trips drop column notes;
alter table public.items add column notes_ydoc text;

-- ---------- 4. functions that mentioned lists or the dropped notes ----------
create or replace function public.create_trip(p jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare t jsonb := p -> 'trip'; v_id uuid := (p -> 'trip' ->> 'id')::uuid;
begin
  insert into public.trips (id, owner_id, title, description, destination_label, center_lat, center_lng,
                            start_date, end_date, num_days, timezone, currency, home_currency, city_pack)
  values (v_id, auth.uid(), t ->> 'title', coalesce(t ->> 'description', ''), coalesce(t ->> 'destination_label', ''),
          (t ->> 'center_lat')::double precision, (t ->> 'center_lng')::double precision,
          (t ->> 'start_date')::date, (t ->> 'end_date')::date, (t ->> 'num_days')::int,
          coalesce(t ->> 'timezone', 'UTC'), coalesce(t ->> 'currency', 'USD'), t ->> 'home_currency', t ->> 'city_pack');

  insert into public.days (id, trip_id, day_index, date, sort_key)
  select x.id, v_id, x.day_index, x.date, x.sort_key
  from jsonb_to_recordset(coalesce(p -> 'days', '[]')) as x(id uuid, day_index int, date date, sort_key text);

  -- the days trigger added a Plan A to each day; give it the client's id
  insert into public.day_plans (id, trip_id, day_id, label, title, is_primary, sort_key)
  select x.id, v_id, x.day_id, x.label, coalesce(x.title, ''), x.is_primary, x.sort_key
  from jsonb_to_recordset(coalesce(p -> 'plans', '[]')) as x(id uuid, day_id uuid, label text, title text, is_primary boolean, sort_key text)
  on conflict (day_id, label) do update set id = excluded.id;

  insert into public.trip_members (id, trip_id, invite_email, display_name, role, status, invite_token)
  select x.id, v_id, lower(x.email), coalesce(x.display_name, ''), x.role::public.member_role, 'pending', x.invite_token
  from jsonb_to_recordset(coalesce(p -> 'invites', '[]')) as x(id uuid, email text, display_name text, role text, invite_token text);

  return v_id;
end $$;

-- p = { trip_id, trip: {start_date, end_date, num_days}, insert_days, insert_plans,
--       update_days: [{id, date, day_index}], delete_day_ids: [uuid], move_items: [{id, day_plan_id, sort_key}] }
create or replace function public.apply_trip_changes(p jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_trip uuid := (p ->> 'trip_id')::uuid;
begin
  if not public.is_member(v_trip, 'editor') then
    raise exception 'not allowed to edit this trip' using errcode = '42501';
  end if;

  update public.trips set
    start_date = (p -> 'trip' ->> 'start_date')::date,
    end_date = (p -> 'trip' ->> 'end_date')::date,
    num_days = (p -> 'trip' ->> 'num_days')::int
  where id = v_trip and p ? 'trip';

  -- move stops off the days that are about to go (to the new last day)
  update public.items i set day_plan_id = x.day_plan_id, sort_key = x.sort_key
  from jsonb_to_recordset(coalesce(p -> 'move_items', '[]')) as x(id uuid, day_plan_id uuid, sort_key text)
  where i.id = x.id and i.trip_id = v_trip;

  update public.checklists set day_id = null
  where trip_id = v_trip and day_id in (select e::uuid from jsonb_array_elements_text(coalesce(p -> 'delete_day_ids', '[]')) e);

  delete from public.days
  where trip_id = v_trip and id in (select e::uuid from jsonb_array_elements_text(coalesce(p -> 'delete_day_ids', '[]')) e);

  update public.days d set date = x.date, day_index = x.day_index
  from jsonb_to_recordset(coalesce(p -> 'update_days', '[]')) as x(id uuid, date date, day_index int)
  where d.id = x.id and d.trip_id = v_trip;

  insert into public.days (id, trip_id, day_index, date, sort_key)
  select x.id, v_trip, x.day_index, x.date, x.sort_key
  from jsonb_to_recordset(coalesce(p -> 'insert_days', '[]')) as x(id uuid, day_index int, date date, sort_key text);

  insert into public.day_plans (id, trip_id, day_id, label, title, is_primary, sort_key)
  select x.id, v_trip, x.day_id, x.label, coalesce(x.title, ''), x.is_primary, x.sort_key
  from jsonb_to_recordset(coalesce(p -> 'insert_plans', '[]')) as x(id uuid, day_id uuid, label text, title text, is_primary boolean, sort_key text)
  on conflict (day_id, label) do update set id = excluded.id;
end $$;

-- p = [{ id, day_plan_id, sort_key }, …] (two passes: new keys may reuse keys the moved items hold now)
create or replace function public.move_items(p_trip uuid, p jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_count int;
begin
  if not public.is_member(p_trip, 'editor') then
    raise exception 'not allowed to edit this trip' using errcode = '42501';
  end if;
  update public.items i
     set sort_key = 'tmp:' || i.id::text
    from jsonb_array_elements(p) x
   where i.id = (x->>'id')::uuid and i.trip_id = p_trip;
  get diagnostics v_count = row_count;
  if v_count <> jsonb_array_length(p) then
    raise exception 'some items are not on this trip' using errcode = 'P0002';
  end if;
  update public.items i
     set day_plan_id = (x->>'day_plan_id')::uuid,
         sort_key = x->>'sort_key',
         updated_at = now(),
         updated_by = auth.uid()
    from jsonb_array_elements(p) x
   where i.id = (x->>'id')::uuid and i.trip_id = p_trip;
end $$;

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
     where k not in ('updated_at', 'updated_by', 'notes_ydoc') and r -> k is distinct from o -> k;
    if v_changed is null then return null; end if;
    if tg_table_name = 'items' and v_changed <@ array['day_plan_id', 'sort_key'] then v_verb := 'move'; end if;
  end if;
  if tg_op = 'DELETE' and not exists (select 1 from public.trips t where t.id = v_trip) then return null; end if;
  if tg_table_name = 'days' and v_label = '' then v_label := 'Day ' || ((r ->> 'day_index')::int + 1); end if;
  insert into public.activity_log (trip_id, actor_id, verb, entity, entity_id, label, detail)
  values (v_trip, auth.uid(), v_verb, tg_table_name, (r ->> 'id')::uuid, v_label,
          jsonb_strip_nulls(jsonb_build_object('fields', to_jsonb(v_changed))));
  return null;
end $$;

create or replace function public.get_shared_trip(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'trip', to_jsonb(t) - 'share_token' - 'budget_amount',
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'trip_id', m.trip_id, 'display_name', m.display_name,
                           'role', m.role, 'status', m.status, 'user_id', null, 'invite_email', null))
                         from public.trip_members m where m.trip_id = t.id and m.status = 'active'), '[]'),
    'days', coalesce((select jsonb_agg(to_jsonb(d)) from public.days d where d.trip_id = t.id), '[]'),
    'plans', coalesce((select jsonb_agg(to_jsonb(p)) from public.day_plans p where p.trip_id = t.id), '[]'),
    'items', coalesce((select jsonb_agg(to_jsonb(i) - 'notes_ydoc' || jsonb_build_object('cost', null, 'cost_currency', null))
                       from public.items i where i.trip_id = t.id), '[]'),
    'reservations', coalesce((select jsonb_agg(to_jsonb(r) || jsonb_build_object('confirmation_no', '', 'cost', null, 'currency', null, 'notes', ''))
                              from public.reservations r where r.trip_id = t.id), '[]'))
    from public.trips t
   where t.share_token = p_token and t.visibility = 'link'
$$;
