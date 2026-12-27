-- Fails (raises) if a demo user can see a trip they are not a member of.
select id as ken from auth.users where email = 'ken@a2b.test' \gset
select id as you from auth.users where email = 'you@a2b.test' \gset

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'ken', 'role', 'authenticated')::text, true);
do $$ begin
  if (select count(*) from public.trips) <> 1 then raise exception 'Ken should see exactly 1 trip'; end if;
  if exists (select 1 from public.trips where title like 'Winter by the Han%') then raise exception 'Ken can see the Seoul trip'; end if;
end $$;
select set_config('request.jwt.claims', json_build_object('sub', :'you', 'role', 'authenticated')::text, true);
do $$ begin
  if exists (select 1 from public.items i join public.trips t on t.id = i.trip_id where t.title like '5 days in Japan%') then
    raise exception 'You can see Japan items';
  end if;
end $$;
rollback;

begin;
set local role anon;
do $$ begin
  if (select count(*) from public.trips) <> 0 then raise exception 'anon can see trips'; end if;
end $$;
rollback;

select 'rls ok';
