-- M4 Trip Log: items created from a booking, booking details, attachments in private Storage.

-- ---------- items made from a reservation (check-in / check-out, departure…) ----------
alter table public.items
  add column reservation_id uuid references public.reservations (id) on delete cascade,
  add column reservation_role text check (reservation_role in ('start', 'end')),
  add constraint items_reservation_role check ((reservation_id is null) = (reservation_role is null));
create unique index items_reservation_role on public.items (reservation_id, reservation_role)
  where reservation_id is not null;

-- ---------- attachments (files in the private "attachments" bucket, under <trip_id>/) ----------
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  reservation_id uuid references public.reservations (id) on delete cascade,
  item_id uuid references public.items (id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  path text not null unique,
  mime text not null,
  size int not null check (size between 1 and 10485760),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (path like trip_id::text || '/%')
);
create index attachments_trip on public.attachments (trip_id);
alter table public.attachments enable row level security;
create policy attachments_select on public.attachments for select to authenticated using (public.is_member(trip_id));
create policy attachments_write on public.attachments for all to authenticated
  using (public.is_member(trip_id, 'editor')) with check (public.is_member(trip_id, 'editor'));

-- the trip id is the first folder of an object's name; anything else belongs to no trip
create function public.storage_trip(p_name text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return split_part(p_name, '/', 1)::uuid;
exception when others then
  return null;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 10485760,
        array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/gif', 'text/plain'])
on conflict (id) do nothing;

create policy attachments_read on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and public.is_member(public.storage_trip(name)));
create policy attachments_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and public.is_member(public.storage_trip(name), 'editor'));
create policy attachments_remove on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and public.is_member(public.storage_trip(name), 'editor'));
