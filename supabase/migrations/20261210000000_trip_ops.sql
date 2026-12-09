-- M1: trip summaries, profile defaults from sign-up, and atomic trip operations.
-- The RPCs run as the caller (security invoker), so every statement is still checked by RLS.

-- ---------- profiles: take name and home currency from sign-up metadata ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cur text := upper(coalesce(new.raw_user_meta_data ->> 'home_currency', ''));
begin
  insert into public.profiles (id, name, home_currency)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)),
          case when cur ~ '^[A-Z]{3}$' then cur else 'SGD' end)
  on conflict (id) do nothing;
  return new;
end $$;

-- the seed inserts auth users before this migration's version of the trigger existed in older
-- databases; make sure every user has a profile
insert into public.profiles (id, name)
select u.id, coalesce(nullif(u.raw_user_meta_data ->> 'name', ''), split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;

-- ---------- trip list ----------
create view public.trip_summaries with (security_invoker = true) as
select t.id, t.title, t.destination_label, t.start_date, t.end_date, t.num_days, t.updated_at,
  (select count(*) from public.items i join public.day_plans p on p.id = i.day_plan_id
    where i.trip_id = t.id and p.is_primary and i.type = 'place')::int as stop_count,
  (select count(*) from public.trip_members m where m.trip_id = t.id and m.status = 'active')::int as member_count,
  (select m.role from public.trip_members m where m.trip_id = t.id and m.user_id = auth.uid() and m.status = 'active') as my_role
from public.trips t;
grant select on public.trip_summaries to authenticated;

-- ---------- create a trip with its days, Plan A per day, default list and invites ----------
-- p = { trip: {...trips columns}, days: [...], plans: [...], lists: [...], invites: [{id, email, role, display_name, invite_token}] }
create function public.create_trip(p jsonb) returns uuid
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

  insert into public.lists (id, trip_id, title, colour, sort_key)
  select x.id, v_id, x.title, x.colour, x.sort_key
  from jsonb_to_recordset(coalesce(p -> 'lists', '[]')) as x(id uuid, title text, colour text, sort_key text);

  insert into public.trip_members (id, trip_id, invite_email, display_name, role, status, invite_token)
  select x.id, v_id, lower(x.email), coalesce(x.display_name, ''), x.role::public.member_role, 'pending', x.invite_token
  from jsonb_to_recordset(coalesce(p -> 'invites', '[]')) as x(id uuid, email text, display_name text, role text, invite_token text);

  return v_id;
end $$;
revoke all on function public.create_trip(jsonb) from public;
grant execute on function public.create_trip(jsonb) to authenticated;

-- ---------- apply a date change computed by src/domain/trip-ops.ts ----------
-- p = { trip_id, trip: {start_date, end_date, num_days}, insert_days, insert_plans, insert_lists,
--       update_days: [{id, date, day_index}], delete_day_ids: [uuid], move_items: [{id, day_plan_id, list_id, sort_key}] }
create function public.apply_trip_changes(p jsonb) returns void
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

  insert into public.lists (id, trip_id, title, colour, sort_key)
  select x.id, v_trip, x.title, x.colour, x.sort_key
  from jsonb_to_recordset(coalesce(p -> 'insert_lists', '[]')) as x(id uuid, title text, colour text, sort_key text);

  -- move items off the days that are about to go
  update public.items i set day_plan_id = x.day_plan_id, list_id = x.list_id, sort_key = x.sort_key
  from jsonb_to_recordset(coalesce(p -> 'move_items', '[]')) as x(id uuid, day_plan_id uuid, list_id uuid, sort_key text)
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
revoke all on function public.apply_trip_changes(jsonb) from public;
grant execute on function public.apply_trip_changes(jsonb) to authenticated;
