-- M10 notifications: per-kind preferences on the profile, rows made by triggers (comments,
-- people joining, bookings from email) and by the "Trip starts tomorrow" digest.
-- Clients read their own and mark them read; nobody inserts directly.

alter table public.profiles add column notification_prefs jsonb not null default '{}';

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  trip_id uuid references public.trips (id) on delete cascade,
  kind text not null check (kind in ('mention', 'comment', 'joined', 'email_booking', 'trip_soon')),
  payload jsonb not null default '{}',
  -- de-duplicates the digest: one per person per trip start date
  dedupe_key text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  emailed_at timestamptz
);
create index notifications_user on public.notifications (user_id, created_at desc);
create unique index notifications_dedupe on public.notifications (user_id, dedupe_key) where dedupe_key is not null;
alter table public.notifications enable row level security;
create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = auth.uid());
-- marking read is the only change a person can make (column grant below)
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, update on public.notifications from authenticated, anon;
grant update (read_at) on public.notifications to authenticated;

-- Defaults mirror DEFAULT_PREFS in src/domain/notifications.ts.
create function public.notif_default(p_kind text, p_channel text) returns boolean
language sql immutable set search_path = '' as $$
  select case
    when p_channel = 'inApp' then true
    when p_kind in ('mention', 'email_booking', 'trip_soon') then true
    else false
  end
$$;

create function public.notif_wants(p_user uuid, p_kind text, p_channel text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select case jsonb_typeof(p.notification_prefs -> p_kind -> p_channel)
              when 'boolean' then (p.notification_prefs -> p_kind ->> p_channel)::boolean end
       from public.profiles p where p.id = p_user),
    public.notif_default(p_kind, p_channel))
$$;

create function public.notify(p_user uuid, p_trip uuid, p_kind text, p_payload jsonb, p_key text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or not public.notif_wants(p_user, p_kind, 'inApp') then return; end if;
  insert into public.notifications (user_id, trip_id, kind, payload, dedupe_key)
  values (p_user, p_trip, p_kind, p_payload, p_key)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
end $$;

-- ---------- comments: "mention" for the people named, "comment" for the rest of the trip ----------
create function public.notify_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_payload jsonb; m record;
begin
  select jsonb_build_object(
           'actor', coalesce((select display_name from public.trip_members where trip_id = new.trip_id and user_id = new.author_id), ''),
           'trip', t.title,
           'body', left(new.body, 140),
           'stop', (select name from public.items where id = new.item_id),
           'day', (select n from (select id, row_number() over (order by sort_key) n from public.days where trip_id = new.trip_id) d where d.id = new.day_id))
    into v_payload from public.trips t where t.id = new.trip_id;
  -- comments.mentions holds trip_members ids (src/domain/mentions.ts)
  for m in select id, user_id from public.trip_members
            where trip_id = new.trip_id and status = 'active' and user_id is not null and user_id <> new.author_id loop
    perform public.notify(m.user_id, new.trip_id,
      case when m.id = any (new.mentions) then 'mention' else 'comment' end, v_payload);
  end loop;
  return null;
end $$;
create trigger comments_notify after insert on public.comments for each row execute function public.notify_comment();

-- ---------- someone accepted an invite: tell the owner ----------
create function public.notify_joined() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  if new.status = 'active' and old.status = 'pending' and new.user_id is not null then
    for o in select user_id from public.trip_members where trip_id = new.trip_id and role = 'owner' and user_id <> new.user_id loop
      perform public.notify(o.user_id, new.trip_id, 'joined',
        jsonb_build_object('actor', new.display_name, 'trip', (select title from public.trips where id = new.trip_id)));
    end loop;
  end if;
  return null;
end $$;
create trigger trip_members_notify after update of status on public.trip_members for each row execute function public.notify_joined();

-- ---------- a booking arrived by email: tell the person who forwarded it ----------
create function public.notify_email_booking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.source_email_id is not null then
    perform public.notify((select user_id from public.inbound_emails where id = new.source_email_id), new.trip_id, 'email_booking',
      jsonb_build_object('trip', (select title from public.trips where id = new.trip_id), 'booking', new.title,
                         'date', to_char(new.start_at, 'YYYY-MM-DD')));
  end if;
  return null;
end $$;
create trigger reservations_notify after insert on public.reservations for each row execute function public.notify_email_booking();

-- ---------- "Trip starts tomorrow" (in the trip's own time zone) ----------
-- Payload mirrors tripSoonPayload(): day 1's Plan A stops and the bookings that start that day.
create function public.trip_soon_payload(p_trip uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with t as (select * from public.trips where id = p_trip),
  d1 as (select id from public.days where trip_id = p_trip order by sort_key limit 1),
  stops as (
    select i.name, to_char(i.start_time, 'HH24:MI') as at, i.sort_key
      from public.items i join public.day_plans p on p.id = i.day_plan_id
     where p.day_id = (select id from d1) and p.is_primary
  ),
  bookings as (
    select r.title from public.reservations r, t
     where r.trip_id = p_trip and r.start_at::date = t.start_date order by r.start_at
  )
  select jsonb_build_object(
    'trip', t.title, 'date', to_char(t.start_date, 'YYYY-MM-DD'),
    'stops', (select count(*) from stops),
    'first', (select name from stops order by sort_key collate "C" limit 1),
    'firstAt', (select at from stops order by sort_key collate "C" limit 1),
    'bookings', (select count(*) from bookings),
    'booking', (select title from bookings limit 1))
  from t
$$;

-- p_user null = everyone (the scheduled digest, service role); otherwise only that person's trips.
create function public.notify_trips_starting(p_now timestamptz default now(), p_user uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; v_count integer := 0;
begin
  for r in
    select m.user_id, t.id as trip_id, t.start_date
      from public.trips t join public.trip_members m on m.trip_id = t.id
     where m.status = 'active' and m.user_id is not null
       and (p_user is null or m.user_id = p_user)
       and t.start_date = (p_now at time zone t.timezone)::date + 1
  loop
    perform public.notify(r.user_id, r.trip_id, 'trip_soon', public.trip_soon_payload(r.trip_id),
                          'trip_soon:' || r.trip_id || ':' || r.start_date);
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- a signed-in person checks their own trips when they open the app
create function public.my_due_notifications() returns integer
language sql security definer set search_path = '' as $$
  select case when auth.uid() is null then 0 else public.notify_trips_starting(now(), auth.uid()) end
$$;

revoke all on function public.notif_default(text, text), public.notif_wants(uuid, text, text),
  public.notify(uuid, uuid, text, jsonb, text), public.trip_soon_payload(uuid),
  public.notify_trips_starting(timestamptz, uuid), public.my_due_notifications(),
  public.notify_comment(), public.notify_joined(), public.notify_email_booking() from public, anon, authenticated;
grant execute on function public.my_due_notifications() to authenticated;
grant execute on function public.notify_trips_starting(timestamptz, uuid) to service_role;
