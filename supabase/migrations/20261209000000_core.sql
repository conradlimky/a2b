-- A2B core schema (M0): trips, members, days + day plans, lists, items, reservations,
-- expenses, settlements, checklists, places cache. RLS on every table.
-- Later milestones add attachments, comments, activity_log, guides, journal, inbound email,
-- notifications, route_cache and rate_limits.

-- ---------- enums ----------
create type public.member_role as enum ('owner', 'editor', 'viewer');
create type public.member_status as enum ('pending', 'active');
create type public.trip_visibility as enum ('private', 'link', 'public_guide');
create type public.travel_mode as enum ('walk', 'drive', 'transit', 'cycle', 'flight', 'none');
create type public.item_type as enum ('place', 'note', 'checklist', 'reservation_ref');
create type public.item_kind as enum ('food', 'cafe', 'sight', 'outdoor', 'activity', 'event', 'shop', 'night', 'lodging', 'transit', 'other');
create type public.booking_status as enum ('none', 'todo', 'booked');
create type public.reservation_type as enum ('flight', 'lodging', 'car_rental', 'restaurant', 'train', 'bus', 'ferry', 'activity', 'other');
create type public.reservation_status as enum ('confirmed', 'needs_review');
create type public.expense_category as enum ('lodging', 'food', 'transport', 'activities', 'shopping', 'other');
create type public.split_type as enum ('equal', 'exact', 'percent', 'shares');
create type public.checklist_kind as enum ('packing', 'todo');

-- ---------- audit columns ----------
create function public.touch_row() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end $$;

-- ---------- tables ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  avatar_path text,
  home_currency text not null default 'SGD' check (home_currency ~ '^[A-Z]{3}$'),
  units text not null default 'km' check (units in ('km', 'mi')),
  time_format text not null default '24' check (time_format in ('12', '24')),
  date_format text not null default 'd MMM',
  default_travel_mode public.travel_mode not null default 'transit',
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  settings jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id),
  title text not null check (length(title) between 1 and 200),
  description text not null default '',
  cover_path text,
  destination_label text not null default '',
  center_lat double precision,
  center_lng double precision,
  start_date date,
  end_date date,
  num_days int not null default 1 check (num_days between 1 and 120),
  timezone text not null default 'UTC',
  visibility public.trip_visibility not null default 'private',
  share_token text unique,
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  home_currency text check (home_currency ~ '^[A-Z]{3}$'),
  home_rate numeric,
  home_rate_date date,
  budget_amount numeric,
  notes text not null default '',
  city_pack text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  display_name text not null default '',
  invite_email text,
  invite_token text unique,
  role public.member_role not null default 'editor',
  status public.member_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (trip_id, user_id)
);

create table public.places (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_place_id text not null,
  name text not null,
  name_local text,
  lat double precision not null,
  lng double precision not null,
  address text not null default '',
  types text[] not null default '{}',
  opening_hours jsonb,
  rating numeric,
  rating_count int,
  price_level int,
  phone text,
  website text,
  photo_refs jsonb not null default '[]',
  maps_url text,
  fetched_at timestamptz not null default now(),
  stale_after timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (provider, provider_place_id)
);

create table public.days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  day_index int not null check (day_index >= 0),
  date date,
  title text not null default '',
  colour text check (colour ~* '^#[0-9a-f]{6}$'),
  notes text not null default '',
  timezone text,
  collapsed boolean not null default false,
  hidden_on_map boolean not null default false,
  sort_key text not null collate "C",
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (trip_id, sort_key)
);

create table public.day_plans (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  day_id uuid not null references public.days (id) on delete cascade,
  label text not null check (label ~ '^[A-Z]$'),
  title text not null default '',
  is_primary boolean not null default false,
  hidden_on_map boolean not null default false,
  sort_key text not null collate "C",
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (day_id, label),
  unique (day_id, sort_key)
);
create unique index day_plans_one_primary on public.day_plans (day_id) where is_primary;

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null default 'Places to visit',
  colour text check (colour ~* '^#[0-9a-f]{6}$'),
  icon text,
  collapsed boolean not null default false,
  sort_key text not null collate "C",
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (trip_id, sort_key)
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  day_plan_id uuid references public.day_plans (id) on delete cascade,
  list_id uuid references public.lists (id) on delete cascade,
  type public.item_type not null default 'place',
  kind public.item_kind not null default 'other',
  place_id uuid references public.places (id),
  name text not null default '',
  lat double precision,
  lng double precision,
  address text not null default '',
  approx boolean not null default false,
  sort_key text not null collate "C",
  start_time time,
  duration_minutes int check (duration_minutes is null or duration_minutes between 0 and 2880),
  notes text not null default '',
  cost numeric,
  cost_currency text check (cost_currency ~ '^[A-Z]{3}$'),
  urls text[] not null default '{}',
  booking_status public.booking_status not null default 'none',
  travel_mode_to_next public.travel_mode not null default 'transit',
  opening_hours_text text not null default '',
  closed_weekdays int[] not null default '{}',
  locked boolean not null default false,
  visited boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  check ((day_plan_id is null) <> (list_id is null))
);
create unique index items_plan_order on public.items (day_plan_id, sort_key) where day_plan_id is not null;
create unique index items_list_order on public.items (list_id, sort_key) where list_id is not null;
create index items_trip on public.items (trip_id);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  type public.reservation_type not null,
  title text not null default '',
  confirmation_no text not null default '',
  provider_name text not null default '',
  start_at timestamp, -- wall-clock time in start_tz
  start_tz text,
  end_at timestamp, -- wall-clock time in end_tz
  end_tz text,
  lat double precision,
  lng double precision,
  flight_no text,
  cost numeric,
  currency text check (currency ~ '^[A-Z]{3}$'),
  status public.reservation_status not null default 'confirmed',
  notes text not null default '',
  details jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  description text not null default '',
  amount numeric not null check (amount >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  fx_rate numeric not null default 1 check (fx_rate > 0), -- 1 unit of currency in trip currency
  category public.expense_category not null default 'other',
  date date not null,
  paid_by uuid not null references public.trip_members (id),
  split_type public.split_type not null default 'equal',
  item_id uuid references public.items (id) on delete set null,
  reservation_id uuid references public.reservations (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table public.expense_shares (
  expense_id uuid not null references public.expenses (id) on delete cascade,
  trip_id uuid not null references public.trips (id) on delete cascade,
  member_id uuid not null references public.trip_members (id) on delete cascade,
  value numeric not null check (value >= 0),
  primary key (expense_id, member_id)
);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  from_member uuid not null references public.trip_members (id),
  to_member uuid not null references public.trip_members (id),
  amount numeric not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  settled_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  check (from_member <> to_member)
);

create table public.checklists (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  day_id uuid references public.days (id) on delete cascade,
  title text not null default '',
  kind public.checklist_kind not null default 'todo',
  sort_key text not null collate "C",
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  checklist_id uuid not null references public.checklists (id) on delete cascade,
  text text not null default '',
  done boolean not null default false,
  assignee_id uuid references public.trip_members (id) on delete set null,
  sort_key text not null collate "C",
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (checklist_id, sort_key)
);

-- audit triggers on every table that has updated_at
do $$
declare t text;
begin
  foreach t in array array['profiles','trips','trip_members','places','days','day_plans','lists','items',
                           'reservations','expenses','settlements','checklists','checklist_items'] loop
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_row()', t);
  end loop;
end $$;
