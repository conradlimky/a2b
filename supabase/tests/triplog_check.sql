-- M4 Trip Log: editors add bookings, linked items and files (rows + Storage objects under the
-- trip's folder); viewers and outsiders are refused; deleting a booking takes its items. Rolls back.
select id as ken from auth.users where email = 'ken@a2b.test' \gset
select id as priya from auth.users where email = 'priya@a2b.test' \gset
select id as you from auth.users where email = 'you@a2b.test' \gset

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'ken', 'role', 'authenticated')::text, true);
do $$
declare v_trip uuid := '5a368685-8938-4b47-9378-e23925aa85f3'; v_res uuid := gen_random_uuid(); v_plan uuid;
begin
  insert into public.reservations (id, trip_id, type, title, start_at, start_tz, end_at, end_tz, details)
  values (v_res, v_trip, 'lodging', 'Check ryokan', '2027-04-04 16:00', 'Asia/Tokyo', '2027-04-06 10:00', 'Asia/Tokyo', '{"guests": 3}');
  select p.id into v_plan from public.day_plans p join public.days d on d.id = p.day_id
   where d.trip_id = v_trip and p.is_primary order by d.sort_key offset 1 limit 1;
  insert into public.items (trip_id, day_plan_id, type, kind, name, sort_key, reservation_id, reservation_role)
  values (v_trip, v_plan, 'reservation_ref', 'lodging', 'Check ryokan', 'zz', v_res, 'start');
  begin
    insert into public.items (trip_id, day_plan_id, type, name, sort_key, reservation_id, reservation_role)
    values (v_trip, v_plan, 'reservation_ref', 'dup', 'zzz', v_res, 'start');
    raise exception 'second check-in item allowed';
  exception when unique_violation then null;
  end;
  insert into storage.objects (bucket_id, name, owner_id) values ('attachments', v_trip || '/x-ticket.pdf', auth.uid()::text);
  insert into public.attachments (trip_id, reservation_id, name, path, mime, size)
  values (v_trip, v_res, 'ticket.pdf', v_trip || '/x-ticket.pdf', 'application/pdf', 1200);
  begin
    insert into public.attachments (trip_id, name, path, mime, size)
    values (v_trip, 'elsewhere.pdf', '5b38e009-0b96-47a3-98b2-7a05a96006e7/y.pdf', 'application/pdf', 10);
    raise exception 'attachment path outside its trip allowed';
  exception when check_violation then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('attachments', '5b38e009-0b96-47a3-98b2-7a05a96006e7/z.pdf');
    raise exception 'upload into another trip''s folder allowed';
  exception when insufficient_privilege then null;
  end;
  delete from public.reservations where id = v_res;
  if exists (select 1 from public.items where reservation_id = v_res) then raise exception 'linked items survived'; end if;
  if exists (select 1 from public.attachments where reservation_id = v_res) then raise exception 'attachment rows survived'; end if;
  -- put a file back for the viewer checks below
  insert into public.reservations (id, trip_id, type, title) values (v_res, v_trip, 'other', 'Keep');
  insert into public.attachments (trip_id, reservation_id, name, path, mime, size)
  values (v_trip, v_res, 'ticket.pdf', v_trip || '/x-ticket.pdf', 'application/pdf', 1200);
end $$;

select set_config('request.jwt.claims', json_build_object('sub', :'priya', 'role', 'authenticated')::text, true);
do $$
declare v_trip uuid := '5a368685-8938-4b47-9378-e23925aa85f3';
begin
  if (select count(*) from public.attachments where trip_id = v_trip) <> 1 then raise exception 'viewer should see the file row'; end if;
  if (select count(*) from storage.objects where bucket_id = 'attachments' and name like v_trip || '/%') <> 1 then
    raise exception 'viewer should be able to read the object';
  end if;
  begin
    insert into storage.objects (bucket_id, name) values ('attachments', v_trip || '/viewer.pdf');
    raise exception 'viewer upload allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.reservations (trip_id, type, title) values (v_trip, 'other', 'nope');
    raise exception 'viewer booking allowed';
  exception when insufficient_privilege then null;
  end;
  delete from public.attachments where trip_id = v_trip;
  if not found then null; end if;
  if (select count(*) from public.attachments where trip_id = v_trip) <> 1 then raise exception 'viewer deleted a file row'; end if;
end $$;

select set_config('request.jwt.claims', json_build_object('sub', :'you', 'role', 'authenticated')::text, true);
do $$
begin
  if exists (select 1 from storage.objects where bucket_id = 'attachments' and name like '5a368685-8938-4b47-9378-e23925aa85f3/%') then
    raise exception 'an outsider can see the Japan files';
  end if;
  if exists (select 1 from public.attachments) then raise exception 'an outsider can see attachment rows'; end if;
end $$;
rollback;
\echo 'triplog ok'
