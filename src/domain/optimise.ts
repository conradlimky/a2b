/**
 * Route optimisation for one day plan. Stops with a pin are reordered; anchors stay at their index
 * (locked stops such as the weekday class, booking entries like check-in or a train, lodging),
 * and stops without a pin keep their slot. Start and end default to that night's lodging. Pure.
 */
import type { LatLng } from "@/lib/geo";
import { bySortKey } from "@/lib/order";
import type { ItemUpdate } from "./plan-ops";
import type { Item, Reservation } from "./types";

export const located = (i: Item): i is Item & { lat: number; lng: number } => i.type === "place" && i.lat != null && i.lng != null;
export const anchored = (i: Item, keepTimed = false) =>
  i.locked || i.reservationId != null || i.kind === "lodging" || (keepTimed && i.startTime != null);

/** The stops the optimiser sees, in plan order; `keepTimed` also keeps stops with a set time in place. */
export const optimiseStops = (items: Item[], keepTimed = false) =>
  items.filter(located).map((i) => ({ id: i.id, location: { lat: i.lat, lng: i.lng }, locked: anchored(i, keepTimed) }));

/** Worth offering: at least three stops with a pin, two of them free to move. */
export const canOptimise = (items: Item[]) => {
  const s = optimiseStops(items);
  return s.length >= 3 && s.filter((x) => !x.locked).length >= 2;
};

/** Where the day starts and ends: the lodging you wake up in and the one you sleep in. */
export function dayEnds(stays: { sleeping: { reservation: Reservation; checkIn: boolean }[]; checkOut: Reservation[] }) {
  const at = (r: Reservation | undefined): LatLng | null => (r && r.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : null);
  const tonight = stays.sleeping[0];
  const woke = stays.checkOut[0] ?? (tonight && !tonight.checkIn ? tonight.reservation : undefined);
  return { start: at(woke), end: at(tonight?.reservation), startName: woke?.title ?? null, endName: tonight?.reservation.title ?? null };
}

/** New sort keys so the pinned stops follow `order`; the plan's existing keys are reused. */
export function reorder(items: Item[], order: string[]): ItemUpdate[] {
  const sorted = bySortKey(items);
  const byId = new Map(sorted.map((i) => [i.id, i]));
  const queue = order.map((id) => byId.get(id)!).filter(Boolean);
  const moving = new Set(order);
  const next = sorted.map((i) => (moving.has(i.id) ? queue.shift()! : i));
  return next
    .map((item, k) => ({ item, key: sorted[k].sortKey }))
    .filter(({ item, key }) => item.sortKey !== key)
    .map(({ item, key }) => ({ id: item.id, patch: { dayPlanId: item.dayPlanId, listId: null, sortKey: key } }));
}
