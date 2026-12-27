/**
 * Pure planner operations shared by both backends: placing items (drag and drop, "Move to"),
 * day plans A/B (add, promote), visit times and day patches.
 */
import { DEFAULT_MINUTES } from "@/lib/kinds";
import { bySortKey, keyBetween, keysBetween } from "@/lib/order";
import { parseHM } from "@/lib/time";
import type { ItemPatch, Target } from "./item-ops";
import { isFixed } from "./today";
import type { Day, DayPlan, Item, TripBundle } from "./types";

export type DayPatch = Partial<Pick<Day, "colour" | "title" | "collapsed" | "hiddenOnMap">>;
export type PlanPatch = Partial<Pick<DayPlan, "title" | "hiddenOnMap">>;
export interface ItemUpdate {
  id: string;
  patch: ItemPatch;
}

const inTarget = (t: Target) => (i: Item) => i.dayPlanId === t.dayPlanId;

export const sameTarget = (a: Target, b: Target) => a.dayPlanId === b.dayPlanId;

export const targetOf = (i: Pick<Item, "dayPlanId">): Target => ({ dayPlanId: i.dayPlanId });

/**
 * Patches that put `ids` (in this order) into a day plan at `index`, counted among the
 * items that stay there. Neighbours keep their keys; the moved items get fresh keys between them.
 */
export function placeItems(b: TripBundle, ids: string[], t: Target, index: number): ItemUpdate[] {
  if (!ids.length) return [];
  const moving = new Set(ids);
  const rest = bySortKey(b.items.filter((i) => inTarget(t)(i) && !moving.has(i.id)));
  const at = Math.max(0, Math.min(rest.length, index));
  const keys = keysBetween(rest[at - 1]?.sortKey ?? null, rest[at]?.sortKey ?? null, ids.length);
  return ids.map((id, k) => ({
    id,
    patch: {
      dayPlanId: t.dayPlanId,
      sortKey: keys[k],
    },
  }));
}

/** Apply item updates to a bundle (the optimistic cache uses the same function). */
export const applyItemUpdates = (b: TripBundle, us: ItemUpdate[]): TripBundle => {
  const by = new Map(us.map((u) => [u.id, u.patch]));
  return { ...b, items: b.items.map((i) => (by.has(i.id) ? { ...i, ...by.get(i.id) } : i)) };
};

/** Ids in the order they appear in the planner: days in order (Plan A first). */
export function inTripOrder(b: TripBundle, ids: Iterable<string>): string[] {
  const rank = new Map<string, number>();
  bySortKey(b.days).forEach((d, di) => {
    const plans = bySortKey(b.plans.filter((p) => p.dayId === d.id));
    plans.sort((x, y) => Number(y.isPrimary) - Number(x.isPrimary));
    plans.forEach((p, pi) => rank.set(p.id, di * 100 + pi));
  });
  const want = new Set(ids);
  const container = (i: Item) => rank.get(i.dayPlanId) ?? 2e6;
  return b.items
    .filter((i) => want.has(i.id))
    .sort((x, y) => container(x) - container(y) || (x.sortKey < y.sortKey ? -1 : x.sortKey > y.sortKey ? 1 : 0))
    .map((i) => i.id);
}

// ---------- day plans ----------

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** The first letter from B onwards that this day doesn't use yet (A is always the primary). */
export function nextPlanLabel(plans: Pick<DayPlan, "label">[]): string | null {
  const used = new Set(plans.map((p) => p.label));
  return [...LETTERS].find((l) => !used.has(l)) ?? null;
}

export function buildPlan(b: TripBundle, dayId: string, id: string, title = ""): DayPlan {
  const plans = bySortKey(b.plans.filter((p) => p.dayId === dayId));
  const label = nextPlanLabel(plans);
  if (!label) throw new Error("A day can have at most 26 plans.");
  return {
    id,
    tripId: b.trip.id,
    dayId,
    label,
    title,
    isPrimary: false,
    hiddenOnMap: false,
    sortKey: keyBetween(plans.at(-1)?.sortKey ?? null, null),
  };
}

/**
 * Promote a plan to the day's main plan: it takes the primary flag, the old primary's letter and
 * position; the old primary takes the promoted plan's letter and position. Items stay in their plans.
 */
export function promotePlan(plans: DayPlan[], planId: string): DayPlan[] {
  const p = plans.find((x) => x.id === planId);
  const old = p && plans.find((x) => x.dayId === p.dayId && x.isPrimary);
  if (!p || p.isPrimary || !old) return plans;
  return plans.map((x) =>
    x.id === p.id
      ? { ...x, label: old.label, isPrimary: true, sortKey: old.sortKey }
      : x.id === old.id
        ? { ...x, label: p.label, isPrimary: false, sortKey: p.sortKey }
        : x,
  );
}

/** Remove a non-primary plan and its items. */
export function withoutPlan(b: TripBundle, planId: string): TripBundle {
  const p = b.plans.find((x) => x.id === planId);
  if (!p || p.isPrimary) return b;
  return {
    ...b,
    plans: b.plans.filter((x) => x.id !== planId),
    items: b.items.filter((i) => i.dayPlanId !== planId),
  };
}

// ---------- swapping two days ----------

export interface DaySwap {
  items: ItemUpdate[];
  days: { id: string; patch: DayPatch }[];
}

/** Each stop with the time it sorts by: its own, or the one before it when it has none. */
const timeline = (items: Item[]) => {
  let at = -1;
  return items.map((i) => ({ i, at: (at = parseHM(i.startTime) ?? at) }));
};

/**
 * Two plans trade their stops, times and all (rain on the hike's day). Bookings, locked stops and
 * ones already visited keep their day; the others slot in between them by time. The days' titles go along.
 */
export function swapPlans(b: TripBundle, planA: string, planB: string): DaySwap {
  const stays = (i: Item) => isFixed(i) || i.visited;
  const of = (planId: string) => bySortKey(b.items.filter((i) => i.dayPlanId === planId));
  const into = (planId: string, from: string): ItemUpdate[] => {
    const fixed = timeline(of(planId)).filter((x) => stays(x.i));
    const coming = timeline(of(from)).filter((x) => !stays(x.i));
    const slot = (at: number) => {
      const k = fixed.findIndex((f) => f.at > at);
      return k < 0 ? fixed.length : k;
    };
    return [...fixed.keys(), fixed.length].flatMap((k) => {
      const here = coming.filter((x) => slot(x.at) === k);
      const sortKeys = keysBetween(fixed[k - 1]?.i.sortKey ?? null, fixed[k]?.i.sortKey ?? null, here.length);
      return here.map((x, n) => ({ id: x.i.id, patch: { dayPlanId: planId, sortKey: sortKeys[n] } }));
    });
  };
  const items = [...into(planA, planB), ...into(planB, planA)];
  const day = (planId: string) => b.days.find((d) => d.id === b.plans.find((p) => p.id === planId)?.dayId)!;
  const [x, y] = [day(planA), day(planB)];
  return { items, days: items.length && x.title !== y.title ? [{ id: x.id, patch: { title: y.title } }, { id: y.id, patch: { title: x.title } }] : [] };
}

// ---------- times ----------

/** Visit length in minutes: the item's own, else the default for its kind. */
export const visitMinutes = (i: Pick<Item, "durationMinutes" | "kind">) =>
  i.durationMinutes ?? DEFAULT_MINUTES[i.kind];

/** Start and end, minutes after midnight, when the item has a start time; `assumed` = default length. */
export function visitSpan(i: Pick<Item, "startTime" | "durationMinutes" | "kind" | "type">) {
  const start = parseHM(i.startTime);
  if (start == null) return null;
  if (i.type !== "place" && i.durationMinutes == null) return { start, end: null, assumed: false };
  return { start, end: start + visitMinutes(i), assumed: i.durationMinutes == null };
}
