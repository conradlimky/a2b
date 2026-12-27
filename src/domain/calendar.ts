/**
 * Calendar moves: a stop dragged to a new time (and maybe another day) gets an explicit start
 * time, and its place in the plan follows the clock so the list and the calendar agree. Pure.
 */
import { bySortKey, keyForIndex } from "@/lib/order";
import { fmtHM } from "@/lib/time";
import type { ItemPatch } from "./item-ops";
import type { Item } from "./types";
import { schedule } from "./warnings";

export const SNAP = 15;
export const MIN_DURATION = 15;
export const snap = (min: number, step = SNAP) => Math.round(min / step) * step;

/** Hours shown: 06:00–24:00, widened to fit anything earlier or later (to 02:00 next day). */
export function hourRange(starts: { start: number; end: number }[]): [number, number] {
  const lo = Math.min(360, ...starts.map((s) => s.start));
  const hi = Math.max(1440, ...starts.map((s) => s.end));
  return [Math.max(0, Math.floor(lo / 60) * 60), Math.min(1560, Math.ceil(hi / 60) * 60)];
}

export interface CalendarMove {
  itemId: string;
  /** plan the stop ends up in */
  planId: string;
  start: number;
  duration: number;
}

/**
 * The patch for a calendar move. `plans` maps plan id → its items. The stop goes before the first
 * stop in the target plan that starts later; if that's where it already is, its sort key stays.
 */
export function calendarPatch(plans: Map<string, Item[]>, item: Item, m: CalendarMove): ItemPatch {
  const patch: ItemPatch = { startTime: fmtHM(m.start), durationMinutes: Math.max(MIN_DURATION, m.duration) };
  const others = bySortKey((plans.get(m.planId) ?? []).filter((i) => i.id !== item.id));
  const slots = schedule(others, new Map());
  let at = others.findIndex((i) => (slots.get(i.id)?.start ?? -1) > m.start);
  if (at < 0) at = others.length;
  const same = item.dayPlanId === m.planId;
  const current = same ? bySortKey(plans.get(m.planId) ?? []).findIndex((i) => i.id === item.id) : -1;
  if (!same || current !== at) {
    patch.dayPlanId = m.planId;
    patch.sortKey = keyForIndex(others, at);
  }
  return patch;
}

/** Side-by-side places for blocks whose times overlap: which lane each takes, and how many share the width. */
export function lanes(blocks: { id: string; start: number; end: number }[]): Map<string, { lane: number; of: number }> {
  const out = new Map<string, { lane: number; of: number }>();
  let group: string[] = [];
  let ends: number[] = [];
  const close = () => {
    for (const id of group) out.get(id)!.of = ends.length;
    group = [];
    ends = [];
  };
  for (const b of [...blocks].sort((x, y) => x.start - y.start || y.end - x.end)) {
    if (ends.every((e) => e <= b.start)) close();
    const free = ends.findIndex((e) => e <= b.start);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = b.end;
    group.push(b.id);
    out.set(b.id, { lane, of: 1 });
  }
  close();
  return out;
}
