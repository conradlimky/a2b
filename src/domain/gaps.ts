/**
 * Fill the gap (M15, D89): free time between a day's timed stops (and after the last one, until
 * the evening), and which ideas fit in it: the stop's usual length by kind, travel there and on
 * to the next stop (straight line × 1.3 at the mode's speed), and its opening hours that weekday.
 * Pure. Times are minutes after local midnight.
 */
import { haversineKm, type LatLng } from "@/lib/geo";
import { parseHM } from "@/lib/time";
import type { Candidate } from "./recommend";
import type { Item, ItemKind } from "./types";
import { SPEED_KMH, WALK_KM } from "@/providers/routing/types";
import { parseHours } from "./warnings";

export interface FreeWindow {
  /** the stop before the gap */
  after: Item;
  /** the stop after it; null = the evening after the day's last stop */
  before: Item | null;
  from: number;
  to: number;
}

/** How long a stop of each kind usually takes, minutes. */
export const USUAL_MINUTES: Record<ItemKind, number> = {
  food: 60, cafe: 45, sight: 75, outdoor: 120, activity: 90, event: 60, shop: 45, night: 90, lodging: 30, transit: 30, other: 45,
};

/** The evening ends here for "after the last stop". */
export const EVENING_END = 21 * 60;
/** Shorter gaps aren't worth filling. */
export const MIN_GAP = 60;
const DETOUR = 1.3;
const STEP = 5;

const end = (i: Item, start: number) => start + (i.durationMinutes ?? 30);

export function freeWindows(items: Item[], minMinutes = MIN_GAP): FreeWindow[] {
  const timed = items.flatMap((i) => {
    const s = parseHM(i.startTime);
    return s == null ? [] : [{ i, s, e: end(i, s) }];
  });
  const out: FreeWindow[] = [];
  timed.forEach((x, k) => {
    const next = timed[k + 1];
    const to = next ? next.s : EVENING_END;
    if (to - x.e >= minMinutes) out.push({ after: x.i, before: next?.i ?? null, from: x.e, to });
  });
  return out;
}

export interface Fit {
  start: number;
  minutes: number;
  travelIn: number;
  travelOut: number;
  /** null = opening hours unknown */
  hoursKnown: boolean;
}

const located = (i: Item | null): LatLng | null => (i && i.lat != null && i.lng != null ? { lat: i.lat, lng: i.lng } : null);
const travel = (a: LatLng | null, b: LatLng, kmh: number) => {
  const km = a ? haversineKm(a, b) : 0;
  return Math.ceil(((km * DETOUR) / (km < WALK_KM ? SPEED_KMH.walk : kmh)) * 60);
};

/** Is `c` open for [start, end) on `weekday` (0 = Sunday)? null when its hours are unknown. */
export function openFor(c: Candidate, weekday: number | null, start: number, finish: number): boolean | null {
  if (weekday != null && c.closedWeekdays?.includes(weekday)) return false;
  if (c.hours?.periods.length && weekday != null) {
    return c.hours.periods.some((p) => p.day === weekday && p.open <= start && finish <= p.close);
  }
  const h = parseHours(c.hoursText ?? "");
  if (!h) return null;
  return h.entryOnly ? start >= h.open && start <= h.close : start >= h.open && finish <= h.close;
}

/** Where `c` would go in the window, or null when it doesn't fit (time or opening hours). */
export function fitInto(w: FreeWindow, c: Candidate, kmh: number, weekday: number | null): Fit | null {
  const minutes = USUAL_MINUTES[c.kind] ?? 45;
  const travelIn = travel(located(w.after), c, kmh);
  const out = located(w.before);
  const travelOut = out ? travel(c, out, kmh) : 0;
  const start = Math.ceil((w.from + travelIn) / STEP) * STEP;
  if (start + minutes + travelOut > w.to) return null;
  const open = openFor(c, weekday, start, start + minutes);
  if (open === false) return null;
  return { start, minutes, travelIn, travelOut, hoursKnown: open != null };
}

export interface GapIdea {
  c: Candidate;
  fit: Fit;
}

/** Ideas that fit, fewest minutes on the move first, then known opening hours first; the best of each kind before a second of any. */
export function gapIdeas(w: FreeWindow, candidates: Candidate[], kmh: number, weekday: number | null, limit = 4): GapIdea[] {
  const fits = candidates
    .flatMap((c) => {
      const fit = fitInto(w, c, kmh, weekday);
      return fit ? [{ c, fit }] : [];
    })
    .sort((a, b) => a.fit.travelIn + a.fit.travelOut - (b.fit.travelIn + b.fit.travelOut) || Number(b.fit.hoursKnown) - Number(a.fit.hoursKnown) || a.c.name.localeCompare(b.c.name));
  const first = fits.filter((x, k) => fits.findIndex((y) => y.c.kind === x.c.kind) === k);
  return [...first, ...fits.filter((x) => !first.includes(x))].slice(0, limit);
}
