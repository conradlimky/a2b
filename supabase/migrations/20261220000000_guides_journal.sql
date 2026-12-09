-- M11: guides (public copies of a trip's plan) and the journal (entries, photos, public link).

-- ---------- guides ----------
-- The content is built here from an allow-list (guide_content), never sent by a client, so a
-- guide cannot carry costs, bookings or their itinerary entries, links, files, comments or emails.
create table public.guides (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid unique references public.trips (id) on delete set null,
  author_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null default '',
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,80}$'),
  title text not null,
  destination_label text not null default '',
  city_pack text,
  summary text not null default '' check (length(summary) <= 500),
  day_count integer not null default 0,
  stop_count integer not null default 0,
  content jsonb not null,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index guides_published on public.guides (published_at desc);
alter table public.guides enable row level security;
create policy guides_read on public.guides for select to anon, authenticated using (true);
revoke insert, update, delete on public.guides from anon, authenticated;

-- Mirrors buildGuideContent() in src/domain/guides.ts.
create function public.guide_content(p_trip uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'version', 1, 'title', t.title, 'description', t.description, 'destinationLabel', t.destination_label,
    'cityPack', t.city_pack, 'timezone', t.timezone,
    'center', case when t.center_lat is null or t.center_lng is null then null
                   else jsonb_build_object('lat', t.center_lat, 'lng', t.center_lng) end,
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('title', d.title, 'colour', d.colour, 'plans', coalesce((
        select jsonb_agg(jsonb_build_object('label', p.label, 'title', p.title, 'isPrimary', p.is_primary, 'stops', coalesce((
          select jsonb_agg(jsonb_build_object(
            'name', i.name, 'kind', i.kind, 'type', i.type, 'lat', i.lat, 'lng', i.lng, 'address', i.address,
            'startTime', to_char(i.start_time, 'HH24:MI'), 'durationMinutes', i.duration_minutes, 'notes', i.notes,
            'travelModeToNext', i.travel_mode_to_next, 'openingHoursText', i.opening_hours_text,
            'closedWeekdays', to_jsonb(i.closed_weekdays), 'placeRef', i.place_ref) order by i.sort_key)
          from public.items i where i.day_plan_id = p.id and i.reservation_id is null), '[]'::jsonb))
          order by p.is_primary desc, p.sort_key)
        from public.day_plans p where p.day_id = d.id), '[]'::jsonb))
        order by d.sort_key)
      from public.days d where d.trip_id = t.id), '[]'::jsonb))
  from public.trips t where t.id = p_trip
$$;

create function public.publish_guide(p_trip uuid, p_summary text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare v_content jsonb; v_stops integer; v_slug text; t public.trips;
begin
  if not public.is_member(p_trip, 'owner') then
    raise exception 'only the owner can publish a guide' using errcode = '42501';
  end if;
  if length(coalesce(p_summary, '')) > 500 then
    raise exception 'keep the summary under 500 characters' using errcode = '22023';
  end if;
  select * into t from public.trips where id = p_trip;
  v_content := public.guide_content(p_trip);
  select count(*) into v_stops from jsonb_path_query(v_content, '$.days[*].plans[*].stops[*]');
  if v_stops = 0 then
    raise exception 'add some stops before publishing a guide' using errcode = '22023';
  end if;
  v_slug := left(trim(both '-' from regexp_replace(lower(t.title), '[^a-z0-9]+', '-', 'g')), 60);
  v_slug := coalesce(nullif(trim(both '-' from v_slug), ''), 'guide') || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
  insert into public.guides (trip_id, author_id, author_name, slug, title, destination_label, city_pack, summary,
                             day_count, stop_count, content)
  values (p_trip, auth.uid(),
          coalesce((select display_name from public.trip_members where trip_id = p_trip and user_id = auth.uid()), ''),
          v_slug, t.title, t.destination_label, t.city_pack, trim(coalesce(p_summary, '')),
          jsonb_array_length(v_content -> 'days'), v_stops, v_content)
  on conflict (trip_id) do update
     set author_id = excluded.author_id, author_name = excluded.author_name, title = excluded.title,
         destination_label = excluded.destination_label, city_pack = excluded.city_pack, summary = excluded.summary,
         day_count = excluded.day_count, stop_count = excluded.stop_count, content = excluded.content, updated_at = now()
  returning slug into v_slug;
  return v_slug;
end $$;

create function public.unpublish_guide(p_trip uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_trip, 'owner') then
    raise exception 'only the owner can unpublish a guide' using errcode = '42501';
  end if;
  delete from public.guides where trip_id = p_trip;
end $$;

-- ---------- journal ----------
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  day_id uuid not null unique references public.days (id) on delete cascade,
  body text not null default '' check (length(body) <= 20000),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create table public.journal_photos (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  day_id uuid not null references public.days (id) on delete cascade,
  item_id uuid references public.items (id) on delete set null,
  storage_path text not null unique,
  width integer not null check (width between 1 and 10000),
  height integer not null check (height between 1 and 10000),
  caption text not null default '' check (length(caption) <= 500),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  check (storage_path like trip_id::text || '/journal/%')
);
create index journal_photos_trip on public.journal_photos (trip_id, day_id);

-- the day (and stop) must belong to the same trip
create function public.journal_day_ok(p_trip uuid, p_day uuid, p_item uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.days where id = p_day and trip_id = p_trip)
     and (p_item is null or exists (select 1 from public.items where id = p_item and trip_id = p_trip))
$$;

alter table public.journal_entries enable row level security;
create policy journal_entries_select on public.journal_entries for select to authenticated using (public.is_member(trip_id));
create policy journal_entries_insert on public.journal_entries for insert to authenticated
  with check (public.is_member(trip_id, 'editor') and public.journal_day_ok(trip_id, day_id));
create policy journal_entries_update on public.journal_entries for update to authenticated
  using (public.is_member(trip_id, 'editor')) with check (public.is_member(trip_id, 'editor') and public.journal_day_ok(trip_id, day_id));
create policy journal_entries_delete on public.journal_entries for delete to authenticated using (public.is_member(trip_id, 'editor'));

alter table public.journal_photos enable row level security;
create policy journal_photos_select on public.journal_photos for select to authenticated using (public.is_member(trip_id));
create policy journal_photos_insert on public.journal_photos for insert to authenticated
  with check (public.is_member(trip_id, 'editor') and public.journal_day_ok(trip_id, day_id, item_id));
create policy journal_photos_delete on public.journal_photos for delete to authenticated using (public.is_member(trip_id, 'editor'));

-- the public link lives apart from trips, so turning it on is not a trip edit
create table public.journal_links (
  trip_id uuid primary key references public.trips (id) on delete cascade,
  token text not null unique
);
alter table public.journal_links enable row level security;
create policy journal_links_select on public.journal_links for select to authenticated using (public.is_member(trip_id));
revoke insert, update, delete on public.journal_links from anon, authenticated;

create function public.set_journal_sharing(p_trip uuid, p_on boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text;
begin
  if not public.is_member(p_trip, 'owner') then
    raise exception 'only the owner can share the journal' using errcode = '42501';
  end if;
  if not p_on then
    delete from public.journal_links where trip_id = p_trip;
    return null;
  end if;
  insert into public.journal_links (trip_id, token)
  values (p_trip, translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/=', '-_'))
  on conflict (trip_id) do nothing;
  select token into v_token from public.journal_links where trip_id = p_trip;
  return v_token;
end $$;

-- Mirrors publicJournal() in src/domain/journal.ts, with photo paths instead of URLs (the server
-- signs them) and the day's colour left to dayColour() (null = the palette by day_index).
create function public.public_journal(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with t as (select tr.* from public.journal_links l join public.trips tr on tr.id = l.trip_id where l.token = p_token),
  d as (select dd.*, row_number() over (order by dd.sort_key) as n from public.days dd where dd.trip_id = (select id from t)),
  days as (
    select d.n, d.sort_key, jsonb_build_object(
      'n', d.n,
      'date', to_char(coalesce(d.date, (select start_date from t) + (d.n::int - 1)), 'YYYY-MM-DD'),
      'title', d.title, 'colour', d.colour, 'dayIndex', d.day_index,
      'body', coalesce((select body from public.journal_entries e where e.day_id = d.id), ''),
      'planned', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'lat', i.lat, 'lng', i.lng,
                                 'startTime', to_char(i.start_time, 'HH24:MI')) order by i.sort_key)
                           from public.items i join public.day_plans p on p.id = i.day_plan_id
                          where p.day_id = d.id and p.is_primary and i.lat is not null and i.lng is not null), '[]'::jsonb),
      'route', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'lat', i.lat, 'lng', i.lng,
                               'startTime', to_char(i.start_time, 'HH24:MI'))
                               order by i.start_time nulls last, p.is_primary desc, p.sort_key, i.sort_key)
                         from public.items i join public.day_plans p on p.id = i.day_plan_id
                        where p.day_id = d.id and i.visited and i.lat is not null and i.lng is not null), '[]'::jsonb),
      'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'path', ph.storage_path, 'width', ph.width,
                                'height', ph.height, 'caption', ph.caption) order by ph.created_at)
                          from public.journal_photos ph where ph.day_id = d.id), '[]'::jsonb)) as j
    from d
  )
  select jsonb_build_object('title', t.title, 'destinationLabel', t.destination_label,
    'days', coalesce((select jsonb_agg(days.j order by days.sort_key) from days
                       where days.j ->> 'body' <> '' or jsonb_array_length(days.j -> 'route') > 0
                          or jsonb_array_length(days.j -> 'photos') > 0), '[]'::jsonb))
  from t
$$;

revoke all on function public.guide_content(uuid), public.journal_day_ok(uuid, uuid, uuid), public.public_journal(text),
  public.publish_guide(uuid, text), public.unpublish_guide(uuid), public.set_journal_sharing(uuid, boolean) from public, anon;
grant execute on function public.publish_guide(uuid, text), public.unpublish_guide(uuid),
  public.set_journal_sharing(uuid, boolean), public.journal_day_ok(uuid, uuid, uuid) to authenticated;
-- the public journal is read by the server route (which signs the photo links)
grant execute on function public.public_journal(text) to service_role;
