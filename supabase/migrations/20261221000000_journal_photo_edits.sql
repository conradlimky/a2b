-- M16 (D91): photos on stops. Editors may change a photo's caption and stop (nothing else);
-- the public journal names the stop a photo is from.

create policy journal_photos_update on public.journal_photos for update to authenticated
  using (public.is_member(trip_id, 'editor'))
  with check (public.is_member(trip_id, 'editor') and public.journal_day_ok(trip_id, day_id, item_id));

-- only the caption and the stop can change: the file, day and trip stay as uploaded
revoke update on public.journal_photos from authenticated;
grant update (caption, item_id) on public.journal_photos to authenticated;

create or replace function public.public_journal(p_token text) returns jsonb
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
                                'height', ph.height, 'caption', ph.caption,
                                'stop', (select i.name from public.items i where i.id = ph.item_id)) order by ph.created_at)
                          from public.journal_photos ph where ph.day_id = d.id), '[]'::jsonb)) as j
    from d
  )
  select jsonb_build_object('title', t.title, 'destinationLabel', t.destination_label,
    'days', coalesce((select jsonb_agg(days.j order by days.sort_key) from days
                       where days.j ->> 'body' <> '' or jsonb_array_length(days.j -> 'route') > 0
                          or jsonb_array_length(days.j -> 'photos') > 0), '[]'::jsonb))
  from t
$$;

revoke all on function public.public_journal(text) from public, anon, authenticated;
grant execute on function public.public_journal(text) to service_role;
