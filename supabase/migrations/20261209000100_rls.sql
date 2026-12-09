-- Access control: membership helper, RLS on every table, and invariants kept by triggers.

-- ---------- helpers ----------
create function public.role_rank(r public.member_role) returns int
language sql immutable as $$
  select case r when 'owner' then 3 when 'editor' then 2 else 1 end
$$;

-- true when the current user is an active member of the trip with at least `min_role`
create function public.is_member(p_trip uuid, min_role public.member_role default 'viewer') returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members m
    where m.trip_id = p_trip
      and m.user_id = auth.uid()
      and m.status = 'active'
      and public.role_rank(m.role) >= public.role_rank(min_role)
  )
$$;
revoke all on function public.is_member(uuid, public.member_role) from public;
grant execute on function public.is_member(uuid, public.member_role) to authenticated;

-- ---------- invariants ----------
-- the creator of a trip becomes its owner member
create function public.trips_add_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.trip_members (trip_id, user_id, display_name, role, status)
  values (new.id, new.owner_id,
          coalesce((select p.name from public.profiles p where p.id = new.owner_id), ''),
          'owner', 'active')
  on conflict (trip_id, user_id) do nothing;
  return new;
end $$;
create trigger trips_add_owner after insert on public.trips
  for each row execute function public.trips_add_owner();

-- every day has a primary Plan A
create function public.days_add_plan_a() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.day_plans (trip_id, day_id, label, is_primary, sort_key)
  values (new.trip_id, new.id, 'A', true, 'a0')
  on conflict do nothing;
  return new;
end $$;
create trigger days_add_plan_a after insert on public.days
  for each row execute function public.days_add_plan_a();

-- a profile row for every new auth user
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.places enable row level security;
alter table public.days enable row level security;
alter table public.day_plans enable row level security;
alter table public.lists enable row level security;
alter table public.items enable row level security;
alter table public.reservations enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements enable row level security;
alter table public.checklists enable row level security;
alter table public.checklist_items enable row level security;

-- profiles: you see and edit your own; tripmates see each other's
create policy profiles_self on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_tripmates on public.profiles for select to authenticated
  using (exists (
    select 1 from public.trip_members a join public.trip_members b on a.trip_id = b.trip_id
    where a.user_id = auth.uid() and a.status = 'active' and b.user_id = profiles.id));

-- trips
-- owner_id check lets `insert … returning` see the new row before the owner membership is visible
create policy trips_select on public.trips for select to authenticated
  using (owner_id = auth.uid() or public.is_member(id));
create policy trips_insert on public.trips for insert to authenticated with check (owner_id = auth.uid());
create policy trips_update on public.trips for update to authenticated
  using (public.is_member(id, 'editor')) with check (public.is_member(id, 'editor'));
create policy trips_delete on public.trips for delete to authenticated using (public.is_member(id, 'owner'));

-- members: any member reads; only owners manage
create policy members_select on public.trip_members for select to authenticated using (public.is_member(trip_id));
create policy members_manage on public.trip_members for all to authenticated
  using (public.is_member(trip_id, 'owner')) with check (public.is_member(trip_id, 'owner'));

-- places cache: readable by signed-in users; written by the service role only
create policy places_read on public.places for select to authenticated using (true);

-- trip-scoped content: viewers read, editors write
do $$
declare t text;
begin
  foreach t in array array['days','day_plans','lists','items','reservations','expenses','expense_shares',
                           'settlements','checklists','checklist_items'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (public.is_member(trip_id))', t);
    execute format('create policy %1$s_write on public.%1$I for all to authenticated
                    using (public.is_member(trip_id, ''editor'')) with check (public.is_member(trip_id, ''editor''))', t);
  end loop;
end $$;
