-- D135, before real trips go online: Supabase grants every new function to anon and authenticated by
-- name, so "revoke … from public" alone left some callable that shouldn't be.

-- it builds a trip's plan without asking who wants it: only publish_guide(), which checks, may use it
revoke execute on function public.guide_content(uuid) from authenticated;

-- signed-out visitors need only the two that open a link: get_shared_trip and invite_preview
revoke execute on function
  public.is_member(uuid, public.member_role), public.transfer_ownership(uuid, uuid), public.accept_invite(text),
  public.leave_trip(uuid), public.set_trip_sharing(uuid, boolean), public.create_trip(jsonb),
  public.apply_trip_changes(jsonb), public.move_items(uuid, jsonb), public.promote_plan(uuid),
  public.save_expense(jsonb)
  from public, anon;

-- triggers run these; nobody calls them
revoke execute on function
  public.trips_add_owner(), public.days_add_plan_a(), public.handle_new_user(), public.log_activity()
  from public, anon, authenticated;

alter function public.touch_row() set search_path = '';
alter function public.role_rank(public.member_role) set search_path = '';
