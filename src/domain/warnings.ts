/**
 * Planner warnings for one day plan: closed that day, outside opening hours (or past a trail's
 * entry cut-off), overlapping the previous stop, outdoors after dark, leaving in rush hour,
 * after the last trains, rain or snow on an outdoor stop, and too much travel in a day. Pure; times are minutes after local midnight.
 */
import type { HourWeather } from "./day-graph";
import type { Item, TravelMode } from "./types";
import { parseHM, weekday } from "@/lib/time";

export interface Hours {
  open: number;
  /** may pass 1440 for places open past midnight */
  close: number;
  /** only arrival must be inside (a trail's entry cut-off) */
  entryOnly: boolean;
}

/** "08:00–22:00", "16:00-01:00", "Entry until 12:00", "Entry 04:00–12:00"; anything else → null. */
function span(text: string): Hours | null {
  const t = text.trim();
  const until = /^entry\s+(?:until|by|closes(?:\s+at)?)\s+(\d{1,2}:\d{2})/i.exec(t);
  if (until) return { open: 0, close: parseHM(until[1])!, entryOnly: true };
  const m = /^(entry\s+)?(\d{1,2}:\d{2})\s*[–—~-]\s*(\d{1,2}:\d{2})/i.exec(t);
  if (!m) return null;
  const open = parseHM(m[2])!;
  let close = parseHM(m[3])!;
  if (close <= open) close += 1440;
  return { open, close, entryOnly: !!m[1] };
}

const DAY = "(sun|mon|tue|wed|thu|fri|sat)";
const dayIndex = (s: string) => ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(s.toLowerCase());

/**
 * The opening periods that count on `weekday` (0 = Sunday): the one span of plain hours text, or
 * that day's part of hours by weekday ("Mon–Thu 09:00–17:00; Sat 11:00–14:00, 17:00–22:00", as
 * `hoursText` writes them). [] = not known (no weekday to look up, or text nobody can read).
 */
export function hoursOn(text: string, weekday?: number | null): Hours[] {
  const t = text.trim();
  if (!new RegExp(`^${DAY}\\b`, "i").test(t)) return [span(t)].flatMap((h) => h ?? []);
  if (weekday == null) return [];
  for (const part of t.split(";")) {
    const m = new RegExp(`^\\s*${DAY}(?:\\s*[–—-]\\s*${DAY})?\\s+(.*)$`, "i").exec(part);
    if (!m) continue;
    const from = dayIndex(m[1]);
    const to = m[2] ? dayIndex(m[2]) : from;
    if ((weekday - from + 7) % 7 <= (to - from + 7) % 7) return m[3].split(",").flatMap((x) => span(x) ?? []);
  }
  return [];
}

/** The first of them, for text with one span a day. */
export const parseHours = (text: string, weekday?: number | null): Hours | null => hoursOn(text, weekday)[0] ?? null;

export interface Slot {
  start: number;
  end: number;
  /** start worked out from the previous stop and travel, not set by hand */
  estimated: boolean;
}

/** Each stop's time: its own start time, or the previous stop's end plus travel. */
export function schedule(items: Item[], travel: Map<string, number>): Map<string, Slot> {
  const out = new Map<string, Slot>();
  let prev: { id: string; end: number } | null = null;
  for (const it of items) {
    const own = parseHM(it.startTime);
    const leg = prev ? travel.get(prev.id) : undefined;
    const start: number | null = own ?? (prev && leg != null ? prev.end + Math.round(leg / 60) : null);
    if (start == null) {
      prev = null;
      continue;
    }
    const slot: Slot = { start, end: start + (it.durationMinutes ?? 0), estimated: own == null };
    out.set(it.id, slot);
    prev = { id: it.id, end: slot.end };
  }
  return out;
}

export type Warning =
  | { kind: "closed" }
  | { kind: "hours"; hours: Hours }
  | { kind: "overlap"; with: string; minutes: number }
  | { kind: "afterDark"; sunset: number }
  | { kind: "rush"; at: number }
  | { kind: "lastTransit"; at: number }
  | ({ kind: "wet" } & Wet)
  | { kind: "travel"; seconds: number };

export interface Wet {
  /** the first wet hour of the visit, or its start when already wet */
  from: number;
  fall: "rain" | "snow";
}

/** mm in an hour before it's worth a coat; a trace of drizzle isn't */
const WET_MM = 0.5;
const EXPOSED = new Set(["outdoor", "event"]);

/** Rain or snow forecast during a stop that's out in the open (parks, trails, markets, festivals). */
export const wetAt = (item: Item, start: number, end: number, hours: HourWeather[] | null): Wet | null =>
  EXPOSED.has(item.kind) ? firstWet(start, end, hours) : null;

/** The first rain or snow forecast between two times of a day. */
export function firstWet(start: number, end: number, hours: HourWeather[] | null): Wet | null {
  if (!hours) return null;
  for (let h = Math.floor(start / 60); h < Math.min(24, Math.max(end, start + 1) / 60); h++) {
    const w = hours[h];
    if (w && w.p >= WET_MM) return { from: Math.max(start, h * 60), fall: (w.snow ?? 0) > 0 ? "snow" : "rain" };
  }
  return null;
}

export interface WarningInput {
  items: Item[];
  date: string | null;
  /** travel from a stop to the next, seconds, keyed by the first stop */
  travel: Map<string, { seconds: number; mode: TravelMode; /** a straight-line guess, not a real route */ estimate?: boolean }>;
  sunset: number | null;
  /** weekday rush windows (already empty on weekends and holidays) */
  rush: [number, number][];
  lastTransit: number | null;
  /** the live hourly forecast for the day, when there is one */
  hours?: HourWeather[] | null;
  /** a day's total travel above this warns; default 3 h */
  travelLimitSeconds?: number;
}

const OUTDOOR = new Set(["outdoor"]);
/** minutes late (by estimated travel) before a fixed start counts as overlapping */
export const LATE_SLACK = 15;

/** Things that make a plan not work are "warn"; things worth knowing are "info". */
export const severity = (w: Warning): "warn" | "info" =>
  w.kind === "rush" || w.kind === "afterDark" || w.kind === "travel" ? "info" : "warn";

export function warningsFor(input: WarningInput): { byItem: Map<string, Warning[]>; day: Warning[] } {
  const { items, date } = input;
  const seconds = new Map([...input.travel].map(([k, v]) => [k, v.seconds]));
  const slots = schedule(items, seconds);
  const byItem = new Map<string, Warning[]>();
  const add = (id: string, w: Warning) => byItem.set(id, [...(byItem.get(id) ?? []), w]);
  const wd = date ? weekday(date) : null;

  items.forEach((it, k) => {
    if (wd != null && it.closedWeekdays.includes(wd)) add(it.id, { kind: "closed" });
    const slot = slots.get(it.id);
    if (!slot) return;
    const outside = (hours: Hours) => {
      // a start just after midnight belongs to a late-closing place's evening
      const s = slot.start < hours.open && slot.start + 1440 < hours.close ? slot.start + 1440 : slot.start;
      const e = s + (slot.end - slot.start);
      return hours.entryOnly ? s > hours.close : s < hours.open || s >= hours.close || e > hours.close;
    };
    // open for lunch and again for dinner: outside only when outside both
    const periods = hoursOn(it.openingHoursText, wd);
    if (periods.length && periods.every(outside)) add(it.id, { kind: "hours", hours: periods.find((h) => slot.start < h.close) ?? periods.at(-1)! });
    const prev = items[k - 1];
    const prevSlot = prev && slots.get(prev.id);
    if (prev && prevSlot && !slot.estimated) {
      // a straight-line travel guess isn't counted against a time someone set on purpose
      const leg = input.travel.get(prev.id);
      const arrive = prevSlot.end + (leg && !leg.estimate ? Math.round(leg.seconds / 60) : 0);
      // travel times are estimates, so arriving a little late isn't flagged; overlapping visits are
      if (prevSlot.end > slot.start || arrive - slot.start > LATE_SLACK)
        add(it.id, { kind: "overlap", with: prev.name, minutes: arrive - slot.start });
    }
    if (OUTDOOR.has(it.kind) && input.sunset != null && slot.end > input.sunset) add(it.id, { kind: "afterDark", sunset: input.sunset });
    const wet = wetAt(it, slot.start, slot.end, input.hours ?? null);
    if (wet) add(it.id, { kind: "wet", ...wet });
    const leg = input.travel.get(it.id);
    if (leg && (leg.mode === "transit" || leg.mode === "drive")) {
      const leave = slot.end;
      if (input.rush.some(([a, b]) => leave >= a && leave < b)) add(it.id, { kind: "rush", at: leave });
      if (leg.mode === "transit" && input.lastTransit != null && leave >= input.lastTransit) add(it.id, { kind: "lastTransit", at: input.lastTransit });
    }
  });

  const total = [...seconds.values()].reduce((s, x) => s + x, 0);
  const day: Warning[] = total > (input.travelLimitSeconds ?? 3 * 3600) ? [{ kind: "travel", seconds: total }] : [];
  return { byItem, day };
}
