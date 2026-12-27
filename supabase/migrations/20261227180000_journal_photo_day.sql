-- M16 (D91): a photo can also move to another day of its trip. The update policy already checks
-- that the day (and the stop) are on the trip.
grant update (day_id) on public.journal_photos to authenticated;
