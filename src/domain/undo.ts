/**
 * Undo/redo for itinerary items: each change records the affected items before and after,
 * and undo writes the "before" side back (redo the "after" side). Pure.
 */
import type { ItemPatch } from "./item-ops";
import type { ItemUpdate } from "./plan-ops";
import type { Item } from "./types";

export interface ItemChange {
  id: string;
  before: Item | null;
  after: Item | null;
}

export const UNDO_LIMIT = 50;

const PATCH_KEYS = [
  "name", "kind", "notes", "address", "lat", "lng", "approx", "startTime", "durationMinutes", "cost", "costCurrency",
  "urls", "bookingStatus", "visited", "locked", "travelModeToNext",
] as const satisfies readonly (keyof ItemPatch)[];
const PLACE_KEYS = ["dayPlanId", "listId", "sortKey"] as const;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Items added, removed or changed between two snapshots of a trip's items. */
export function diffItems(before: Item[], after: Item[]): ItemChange[] {
  const a = new Map(before.map((i) => [i.id, i]));
  const b = new Map(after.map((i) => [i.id, i]));
  const out: ItemChange[] = [];
  for (const [id, x] of a) {
    const y = b.get(id) ?? null;
    if (!y || !same(x, y)) out.push({ id, before: x, after: y });
  }
  for (const [id, y] of b) if (!a.has(id)) out.push({ id, before: null, after: y });
  return out;
}

export interface Restore {
  add: Item[];
  remove: string[];
  /** day/list and order only (one batch) */
  place: ItemUpdate[];
  /** other fields, per item */
  patch: ItemUpdate[];
}

/** The writes that take the current items to one side ("before" = undo, "after" = redo) of the changes. */
export function restore(current: Item[], changes: ItemChange[], side: "before" | "after"): Restore {
  const now = new Map(current.map((i) => [i.id, i]));
  const r: Restore = { add: [], remove: [], place: [], patch: [] };
  for (const c of changes) {
    const want = c[side];
    const have = now.get(c.id) ?? null;
    if (!want) {
      if (have) r.remove.push(c.id);
      continue;
    }
    if (!have) {
      r.add.push(want);
      continue;
    }
    if (PLACE_KEYS.some((k) => have[k] !== want[k]))
      r.place.push({ id: c.id, patch: { dayPlanId: want.dayPlanId, listId: want.listId, sortKey: want.sortKey } });
    const patch: ItemPatch = {};
    for (const k of PATCH_KEYS) if (!same(have[k], want[k])) (patch as Record<string, unknown>)[k] = want[k];
    if (Object.keys(patch).length) r.patch.push({ id: c.id, patch });
  }
  return r;
}

/** Items after a restore, for the optimistic cache. */
export function applyRestore(items: Item[], r: Restore): Item[] {
  const gone = new Set(r.remove);
  const by = new Map<string, ItemPatch>();
  for (const u of [...r.place, ...r.patch]) by.set(u.id, { ...by.get(u.id), ...u.patch });
  return [...items.filter((i) => !gone.has(i.id)).map((i) => (by.has(i.id) ? { ...i, ...by.get(i.id) } : i)), ...r.add];
}
