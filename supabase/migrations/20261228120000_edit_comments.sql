-- People may correct what they wrote: the words of their own comment (and who it mentions), nothing else.
create policy comments_update on public.comments for update to authenticated
  using (author_id = auth.uid() and public.is_member(trip_id))
  with check (author_id = auth.uid() and public.is_member(trip_id));
revoke update on public.comments from authenticated;
grant update (body, mentions) on public.comments to authenticated;
