-- M3 planner RPCs: editors move items and promote plans; viewers are refused. Rolls back.
select id as ken from auth.users where email = 'ken@a2b.test' \gset
select id as priya from auth.users where email = 'priya@a2b.test' \gset
\set trip '5a368685-8938-4b47-9378-e23925aa85f3'

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'ken', 'role', 'authenticated')::text, true);
do $$
declare v_day uuid; v_a uuid; v_b uuid; v_items jsonb; v_trip uuid := '5a368685-8938-4b47-9378-e23925aa85f3';
begin
  select d.id into v_day from public.days d where d.trip_id = v_trip order by d.sort_key limit 1;
  select p.id into v_a from public.day_plans p where p.day_id = v_day and p.is_primary;
  -- swap the first two items of Plan A by giving them each other's keys (needs the two-pass RPC)
  select jsonb_build_array(
           jsonb_build_object('id', x[1], 'day_plan_id', v_a, 'list_id', '', 'sort_key', k[2]),
           jsonb_build_object('id', x[2], 'day_plan_id', v_a, 'list_id', '', 'sort_key', k[1]))
    into v_items
    from (select array_agg(id order by sort_key) x, array_agg(sort_key order by sort_key) k
            from public.items where day_plan_id = v_a) s;
  perform public.move_items(v_trip, v_items);
  insert into public.day_plans (trip_id, day_id, label, sort_key) values (v_trip, v_day, 'B', 'b9') returning id into v_b;
  perform public.promote_plan(v_b);
  if (select label from public.day_plans where id = v_b) <> 'A' or not (select is_primary from public.day_plans where id = v_b) then
    raise exception 'promote failed';
  end if;
  if (select label from public.day_plans where id = v_a) <> 'B' then raise exception 'old A should be B'; end if;
end $$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'priya', 'role', 'authenticated')::text, true);
do $$ begin
  begin
    perform public.move_items('5a368685-8938-4b47-9378-e23925aa85f3', '[]'::jsonb);
    raise exception 'viewer moved items';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.promote_plan((select id from public.day_plans where trip_id = '5a368685-8938-4b47-9378-e23925aa85f3' limit 1));
    raise exception 'viewer promoted a plan';
  exception when insufficient_privilege then null;
  end;
  update public.days set colour = '#E11D48' where trip_id = '5a368685-8938-4b47-9378-e23925aa85f3';
  if found then raise exception 'viewer recoloured a day'; end if;
end $$;
rollback;

select 'planner ok';
