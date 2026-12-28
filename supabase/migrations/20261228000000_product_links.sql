-- A thing to buy can carry its product page: the link, and the title and picture its card shows
-- (the shop's own picture by address, or a small one of yours inside the row).
alter table public.checklist_items
  add column link jsonb check (
    link is null or (
      jsonb_typeof(link) = 'object'
      and link->>'url' ~ '^https://'
      and char_length(link->>'url') <= 2000
      and (link->>'image' is null or link->>'image' ~ '^(https://|data:image/(jpeg|png|webp);base64,)')
      and octet_length(link::text) < 200000
    )
  );
