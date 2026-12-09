-- M5 collaboration: role/ownership guards, invites, comments, activity log, shared notes (Yjs),
-- public share links, Realtime publication.

-- ---------- guards ----------
-- only the owner changes who owns a trip and whether it is shared
create function public.trips_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null
     and (new.owner_id is distinct from old.owner_id
          or new.visibility is distinct from old.visibility
          or new.share_token is distinct from old.share_token)
     and not public.is_member(old.id, 'owner') then
    raise exception 'only the owner can change ownership or sharing' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trips_guard before update on public.trips for each row execute function public.trips_guard();

-- exactly one owner: the owner role moves only through transfer_ownership()
create function public.members_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null or current_setting('a2b.transfer', true) = 'on' then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' then
    if old.role = 'owner' and exists (select 1 from public.trips t where t.id = old.trip_id) then
      raise exception 'the owner can''t be removed' using errcode = '42501';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' and new.role = 'owner'
     and not exists (select 1 from public.trips t where t.id = new.trip_id and t.owner_id = new.user_id) then
    raise exception 'use transfer_ownership' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and (new.role = 'owner') <> (old.role = 'owner') then
    raise exception 'use transfer_ownership' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger members_guard before insert or update or delete on public.trip_members
  for each row execute function public.members_guard();

-- ---------- members ----------
create function public.transfer_ownership(p_trip uuid, p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not public.is_member(p_trip, 'owner') then
    raise exception 'only the owner can hand the trip over' using errcode = '42501';
  end if;
  select user_id into v_user from public.trip_members
   where id = p_member and trip_id = p_trip and status = 'active' and user_id is not null and role <> 'owner';
  if v_user is null then raise exception 'pick someone who has joined the trip' using errcode = '22023'; end if;
  perform set_config('a2b.transfer', 'on', true);
  update public.trips set owner_id = v_user where id = p_trip;
  update public.trip_members set role = 'editor' where trip_id = p_trip and role = 'owner';
  update public.trip_members set role = 'owner' where id = p_member;
  perform set_config('a2b.transfer', 'off', true);
end $$;

-- the invitee (signed in with the invited email) joins; returns the trip id
create function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_m public.trip_members; v_email text; v_name text;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into v_m from public.trip_members where invite_token = p_token and status = 'pending';
  if v_m.id is null then raise exception 'this invite has been used or withdrawn' using errcode = 'P0002'; end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  if v_email is distinct from lower(v_m.invite_email) then
    raise exception 'this invite is for %', v_m.invite_email using errcode = '42501';
  end if;
  if exists (select 1 from public.trip_members where trip_id = v_m.trip_id and user_id = auth.uid()) then
    delete from public.trip_members where id = v_m.id;
    return v_m.trip_id;
  end if;
  select name into v_name from public.profiles where id = auth.uid();
  update public.trip_members
     set user_id = auth.uid(), status = 'active', invite_token = null,
         display_name = coalesce(nullif(v_name, ''), display_name)
   where id = v_m.id;
  return v_m.trip_id;
end $$;

-- what an invite link shows before accepting (trip title, inviter, role) — nothing else
create function public.invite_preview(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('trip_id', t.id, 'title', t.title, 'role', m.role, 'email', m.invite_email,
                            'owner', (select o.display_name from public.trip_members o where o.trip_id = t.id and o.role = 'owner'))
    from public.trip_members m join public.trips t on t.id = m.trip_id
   where m.invite_token = p_token and m.status = 'pending'
$$;

create function public.leave_trip(p_trip uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.is_member(p_trip, 'owner') then
    raise exception 'hand the trip to someone else before leaving' using errcode = '42501';
  end if;
  delete from public.trip_members where trip_id = p_trip and user_id = auth.uid();
end $$;

revoke all on function public.transfer_ownership(uuid, uuid), public.accept_invite(text), public.leave_trip(uuid) from public;
grant execute on function public.transfer_ownership(uuid, uuid), public.accept_invite(text), public.leave_trip(uuid) to authenticated;
revoke all on function public.invite_preview(text) from public;
grant execute on function public.invite_preview(text) to anon, authenticated;

-- ---------- comments (any member, including viewers, may comment) ----------
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  item_id uuid references public.items (id) on delete cascade,
  day_id uuid references public.days (id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (length(body) between 1 and 4000),
  mentions uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  check (item_id is not null or day_id is not null)
);
create index comments_trip on public.comments (trip_id);
alter table public.comments enable row level security;
create policy comments_select on public.comments for select to authenticated using (public.is_member(trip_id));
create policy comments_insert on public.comments for insert to authenticated
  with check (author_id = auth.uid() and public.is_member(trip_id));
create policy comments_delete on public.comments for delete to authenticated
  using (author_id = auth.uid() or public.is_member(trip_id, 'owner'));

-- ---------- activity log (written by triggers only) ----------
create table public.activity_log (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips (id) on delete cascade,
  actor_id uuid,
  verb text not null,
  entity text not null,
  entity_id uuid,
  label text not null default '',
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_trip on public.activity_log (trip_id, created_at desc);
alter table public.activity_log enable row level security;
create policy activity_select on public.activity_log for select to authenticated using (public.is_member(trip_id));

create function public.log_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb := to_jsonb(coalesce(new, old));
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  v_trip uuid := coalesce((r ->> 'trip_id')::uuid, case when tg_table_name = 'trips' then (r ->> 'id')::uuid end);
  v_verb text := lower(tg_op);
  v_label text := coalesce(r ->> 'name', r ->> 'title', r ->> 'display_name', left(r ->> 'body', 80), '');
  v_changed text[];
begin
  if auth.uid() is null then return null; end if;            -- seeds, migrations, service jobs
  if tg_op = 'UPDATE' then
    select array_agg(k) into v_changed from jsonb_object_keys(r) k
     where k not in ('updated_at', 'updated_by') and r -> k is distinct from o -> k;
    if v_changed is null then return null; end if;
    if tg_table_name = 'items' and v_changed <@ array['day_plan_id', 'list_id', 'sort_key'] then v_verb := 'move'; end if;
  end if;
  if tg_op = 'DELETE' and not exists (select 1 from public.trips t where t.id = v_trip) then return null; end if;
  if tg_table_name = 'days' and v_label = '' then v_label := 'Day ' || ((r ->> 'day_index')::int + 1); end if;
  insert into public.activity_log (trip_id, actor_id, verb, entity, entity_id, label, detail)
  values (v_trip, auth.uid(), v_verb, tg_table_name, (r ->> 'id')::uuid, v_label,
          jsonb_strip_nulls(jsonb_build_object('fields', to_jsonb(v_changed))));
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['trips','trip_members','days','day_plans','lists','items','reservations','attachments','comments'] loop
    execute format('create trigger %1$s_activity after insert or update or delete on public.%1$I
                    for each row execute function public.log_activity()', t);
  end loop;
end $$;

-- ---------- shared notes: Yjs state next to the plain text ----------
alter table public.days add column notes_ydoc text;

-- ---------- public share link ----------
create function public.set_trip_sharing(p_trip uuid, p_on boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text;
begin
  if not public.is_member(p_trip, 'owner') then
    raise exception 'only the owner can share a link' using errcode = '42501';
  end if;
  if p_on then
    v_token := coalesce((select share_token from public.trips where id = p_trip),
                        translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/=', '-_'));
    update public.trips set visibility = 'link', share_token = v_token where id = p_trip;
  else
    update public.trips set visibility = 'private', share_token = null where id = p_trip;
  end if;
  return v_token;
end $$;

-- read-only copy for anyone with the link: no emails, money, confirmation numbers, files or comments
create function public.get_shared_trip(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'trip', to_jsonb(t) - 'share_token' - 'budget_amount' - 'notes',
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'trip_id', m.trip_id, 'display_name', m.display_name,
                           'role', m.role, 'status', m.status, 'user_id', null, 'invite_email', null))
                         from public.trip_members m where m.trip_id = t.id and m.status = 'active'), '[]'),
    'days', coalesce((select jsonb_agg(to_jsonb(d) - 'notes_ydoc') from public.days d where d.trip_id = t.id), '[]'),
    'plans', coalesce((select jsonb_agg(to_jsonb(p)) from public.day_plans p where p.trip_id = t.id), '[]'),
    'lists', coalesce((select jsonb_agg(to_jsonb(l)) from public.lists l where l.trip_id = t.id), '[]'),
    'items', coalesce((select jsonb_agg(to_jsonb(i) || jsonb_build_object('cost', null, 'cost_currency', null))
                       from public.items i where i.trip_id = t.id), '[]'),
    'reservations', coalesce((select jsonb_agg(to_jsonb(r) || jsonb_build_object('confirmation_no', '', 'cost', null, 'currency', null, 'notes', ''))
                              from public.reservations r where r.trip_id = t.id), '[]'))
    from public.trips t
   where t.share_token = p_token and t.visibility = 'link'
$$;
revoke all on function public.set_trip_sharing(uuid, boolean) from public;
grant execute on function public.set_trip_sharing(uuid, boolean) to authenticated;
revoke all on function public.get_shared_trip(text) from public;
grant execute on function public.get_shared_trip(text) to anon, authenticated;

-- ---------- Realtime: row changes reach members (RLS still applies per subscriber) ----------
do $$
declare t text;
begin
  foreach t in array array['trips','trip_members','days','day_plans','lists','items','reservations','attachments',
                           'expenses','expense_shares','checklists','checklist_items','comments','activity_log'] loop
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;
