-- M24, M25: how many of a thing, which compartment of the suitcase it's packed in, which shop it's
-- to be bought from; shopping lists; and the names people give their compartments.

alter type public.checklist_kind add value if not exists 'shopping';

alter table public.checklist_items
  add column qty smallint not null default 1 check (qty between 1 and 99),
  add column slot text check (slot is null or char_length(slot) between 1 and 20),
  add column shop text check (shop is null or char_length(shop) between 1 and 200);

alter table public.checklists
  add column slot_names jsonb not null default '{}'::jsonb
    check (jsonb_typeof(slot_names) = 'object' and pg_column_size(slot_names) < 2000);
