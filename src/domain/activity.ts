/**
 * Activity entries from a before/after pair of bundles: what the database triggers record,
 * worked out by diffing (fixture backend). Entity names match the tables.
 */
import type { ActivityEntry, TripBundle } from "./types";

type Row = { id: string } & Record<string, unknown>;
const COLLECTIONS: [keyof TripBundle, string][] = [
  ["members", "trip_members"],
  ["days", "days"],
  ["plans", "day_plans"],
  ["lists", "lists"],
  ["items", "items"],
  ["reservations", "reservations"],
  ["attachments", "attachments"],
  ["comments", "comments"],
  ["expenses", "expenses"],
  ["settlements", "settlements"],
];
const MOVE = new Set(["dayPlanId", "listId", "sortKey"]);

export function labelOf(r: Record<string, unknown>, entity: string): string {
  const v = r.name ?? r.title ?? r.displayName ?? r.description ?? (typeof r.body === "string" ? r.body.slice(0, 80) : undefined);
  if ((v === "" || v == null) && entity === "days" && typeof r.dayIndex === "number") return `Day ${r.dayIndex + 1}`;
  return typeof v === "string" ? v : "";
}

function changedFields(a: Record<string, unknown>, b: Record<string, unknown>): string[] {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}

export function diffActivity(
  before: TripBundle,
  after: TripBundle,
  actorId: string,
  now: string,
  newId: () => string,
): ActivityEntry[] {
  const out: ActivityEntry[] = [];
  const push = (verb: ActivityEntry["verb"], entity: string, r: Record<string, unknown>, fields: string[] = []) =>
    out.push({ id: newId(), tripId: after.trip.id, actorId, verb, entity, entityId: (r.id as string) ?? null, label: labelOf(r, entity), fields, createdAt: now });
  const tf = changedFields(before.trip as unknown as Record<string, unknown>, after.trip as unknown as Record<string, unknown>);
  if (tf.length) push("update", "trips", after.trip as unknown as Record<string, unknown>, tf);
  for (const [key, entity] of COLLECTIONS) {
    const a = new Map(((before[key] ?? []) as unknown as Row[]).map((r) => [r.id, r]));
    const b = new Map(((after[key] ?? []) as unknown as Row[]).map((r) => [r.id, r]));
    for (const [id, r] of b) {
      const old = a.get(id);
      if (!old) push("insert", entity, r);
      else {
        const f = changedFields(old, r);
        if (f.length) push(entity === "items" && f.every((x) => MOVE.has(x)) ? "move" : "update", entity, r, f);
      }
    }
    for (const [id, r] of a) if (!b.has(id)) push("delete", entity, r);
  }
  return out;
}
