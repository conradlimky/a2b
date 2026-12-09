-- M3 planner writes that touch unique keys on several rows at once.
-- Both run as the caller (security invoker), so RLS still applies to every statement.

-- ---------- move several items (drag and drop of a selection, "Move to day") ----------
-- p = [{ id, day_plan_id, list_id, sort_key }, …]. Two passes, because the new keys may reuse
-- keys the moved items hold now, and the per-container unique index is checked row by row.
create function public.move_items(p_trip uuid, p jsonb) returns void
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
     set day_plan_id = nullif(x->>'day_plan_id', '')::uuid,
         list_id = nullif(x->>'list_id', '')::uuid,
         sort_key = x->>'sort_key',
         updated_at = now(),
         updated_by = auth.uid()
    from jsonb_array_elements(p) x
   where i.id = (x->>'id')::uuid and i.trip_id = p_trip;
end $$;
revoke all on function public.move_items(uuid, jsonb) from public;
grant execute on function public.move_items(uuid, jsonb) to authenticated;

-- ---------- promote a plan to the day's Plan A ----------
-- The promoted plan takes the old primary's letter and position and vice versa (see
-- promotePlan in src/domain/plan-ops.ts). A free letter parks the old primary in between.
create function public.promote_plan(p_plan uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_new public.day_plans;
  v_old public.day_plans;
  v_free text;
begin
  select * into v_new from public.day_plans where id = p_plan;
  if not found then
    raise exception 'plan not found' using errcode = 'P0002';
  end if;
  if not public.is_member(v_new.trip_id, 'editor') then
    raise exception 'not allowed to edit this trip' using errcode = '42501';
  end if;
  if v_new.is_primary then return; end if;
  select * into v_old from public.day_plans where day_id = v_new.day_id and is_primary;
  select l into v_free
    from unnest(string_to_array('ZYXWVUTSRQPONMLKJIHGFEDCB', null)) l
   where not exists (select 1 from public.day_plans where day_id = v_new.day_id and label = l)
   limit 1;
  if v_free is null then
    raise exception 'no free plan letter' using errcode = '23505';
  end if;
  update public.day_plans
     set is_primary = false, label = v_free, sort_key = 'tmp:' || id::text
   where id = v_old.id;
  update public.day_plans
     set is_primary = true, label = v_old.label, sort_key = v_old.sort_key,
         updated_at = now(), updated_by = auth.uid()
   where id = v_new.id;
  update public.day_plans
     set label = v_new.label, sort_key = v_new.sort_key,
         updated_at = now(), updated_by = auth.uid()
   where id = v_old.id;
end $$;
revoke all on function public.promote_plan(uuid) from public;
grant execute on function public.promote_plan(uuid) to authenticated;
