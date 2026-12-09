/** Rows → domain for attachments, comments and the activity feed (re-exported from mappers.ts). */
import type { ActivityEntry, Attachment, Comment } from "@/domain/types";
import type { Row } from "./mappers";

export const toAttachment = (r: Row<"attachments">): Attachment => ({
  id: r.id,
  tripId: r.trip_id,
  reservationId: r.reservation_id,
  itemId: r.item_id,
  name: r.name,
  path: r.path,
  mime: r.mime,
  size: r.size,
  createdAt: r.created_at,
});

export const toComment = (r: Row<"comments">): Comment => ({
  id: r.id,
  tripId: r.trip_id,
  itemId: r.item_id,
  dayId: r.day_id,
  authorId: r.author_id,
  body: r.body,
  mentions: r.mentions,
  createdAt: r.created_at,
});

export const toActivity = (r: Row<"activity_log">): ActivityEntry => ({
  id: String(r.id),
  tripId: r.trip_id,
  actorId: r.actor_id,
  verb: r.verb as ActivityEntry["verb"],
  entity: r.entity,
  entityId: r.entity_id,
  label: r.label,
  fields: ((r.detail as { fields?: string[] } | null)?.fields ?? []) as string[],
  createdAt: r.created_at,
});
