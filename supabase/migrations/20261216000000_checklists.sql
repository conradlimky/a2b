-- M7 checklists: optional amounts on checklist items, and same-trip guards for a checklist's
-- day, an item's checklist and its assignee.

alter table public.checklist_items
  add column amount numeric(14, 2) check (amount is null or amount >= 0),
  add column currency text check (currency is null or currency ~ '^[A-Z]{3}$');

create function public.checklist_same_trip() returns trigger
language plpgsql set search_path = '' as $$
declare r jsonb := to_jsonb(new);
begin
  if tg_table_name = 'checklists' then
    if new.day_id is not null and not exists (
         select 1 from public.days d where d.id = new.day_id and d.trip_id = new.trip_id) then
      raise exception 'that day is on another trip' using errcode = '22023';
    end if;
  else
    if not exists (select 1 from public.checklists c where c.id = (r ->> 'checklist_id')::uuid and c.trip_id = new.trip_id) then
      raise exception 'the item and its checklist must be on the same trip' using errcode = '22023';
    end if;
    if (r ->> 'assignee_id') is not null and not exists (
         select 1 from public.trip_members m where m.id = (r ->> 'assignee_id')::uuid and m.trip_id = new.trip_id) then
      raise exception 'the assignee must be on the trip' using errcode = '22023';
    end if;
  end if;
  return new;
end $$;
create trigger checklists_same_trip before insert or update on public.checklists
  for each row execute function public.checklist_same_trip();
create trigger checklist_items_same_trip before insert or update on public.checklist_items
  for each row execute function public.checklist_same_trip();
