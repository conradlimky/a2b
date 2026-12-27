-- A guide counted stops on every plan, notes included, so Explore said 11 where the guide itself said 9.
create or replace function public.publish_guide(p_trip uuid, p_summary text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare v_content jsonb; v_stops integer; v_main integer; v_slug text; t public.trips;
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
  -- the count people see is the trip's own: places on each day's main plan
  select count(*) into v_main
  from jsonb_path_query(v_content, '$.days[*].plans[*] ? (@.isPrimary == true).stops[*] ? (@.type == "place")');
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
          jsonb_array_length(v_content -> 'days'), v_main, v_content)
  on conflict (trip_id) do update
     set author_id = excluded.author_id, author_name = excluded.author_name, title = excluded.title,
         destination_label = excluded.destination_label, city_pack = excluded.city_pack, summary = excluded.summary,
         day_count = excluded.day_count, stop_count = excluded.stop_count, content = excluded.content, updated_at = now()
  returning slug into v_slug;
  return v_slug;
end $$;

update public.guides set stop_count = (
  select count(*) from jsonb_path_query(content, '$.days[*].plans[*] ? (@.isPrimary == true).stops[*] ? (@.type == "place")'));
