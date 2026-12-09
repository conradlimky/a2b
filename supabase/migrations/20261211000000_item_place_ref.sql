-- M2: an item remembers which provider place it came from ("mock:cafe-onion-seongsu",
-- "google:ChIJ…"), so the details drawer can refetch hours, rating and links. Provider place
-- ids may be stored indefinitely; the shared `places` cache is filled server-side later.
alter table public.items add column place_ref text;
