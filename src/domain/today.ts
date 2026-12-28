/**
 * Today (M13, D85, D86): where the trip is right now, what's on now and next on a day, when to
 * leave for the next stop, and "running late", which pushes the rest of the day back.
 * Times are minutes after local midnight in the day's zone.
 */
import type { Item } from "./types";
import { daysBetween, fmtHM, parseHM } from "@/lib/time";

const dateFmt = new Map<string, Intl.DateTimeFormat>();
/** The calendar date ("YYYY-MM-DD") of an instant in `tz`. */
export function dateInTz(ms: number, tz: string): string {
  let f = dateFmt.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
    dateFmt.set(tz, f);
  }
  return f.format(new Date(ms));
}

export type TripPhase =
  | { phase: "undated" }
  | { phase: "before"; daysToGo: number }
  | { phase: "during"; index: number }
  | { phase: "after"; daysSince: number };

/** Which day of the trip it is now; each day is judged in its own zone. */
export function tripPhase(days: { date: string | null; tz: string }[], nowMs: number): TripPhase {
  const dated = days.filter((d): d is { date: string; tz: string } => d.date != null);
  if (!dated.length || dated.length !== days.length) return { phase: "undated" };
  const i = days.findIndex((d) => dateInTz(nowMs, d.tz) === d.date);
  if (i >= 0) return { phase: "during", index: i };
  const first = dated[0];
  const today = dateInTz(nowMs, first.tz);
  if (today < first.date) return { phase: "before", daysToGo: daysBetween(today, first.date) };
  const last = dated[dated.length - 1];
  return { phase: "after", daysSince: daysBetween(last.date, dateInTz(nowMs, last.tz)) };
}

/** The index of the trip day that is today, or null outside the trip. */
export function liveIndex(days: { date: string | null; tz: string }[], nowMs: number): number | null {
  const p = tripPhase(days.map((d) => ({ date: d.date, tz: d.tz })), nowMs);
  return p.phase === "during" ? p.index : null;
}

/** Days still to spend money on, today included. */
export function daysLeft(days: { date: string | null; tz: string }[], nowMs: number): number {
  const p = tripPhase(days.map((d) => ({ date: d.date, tz: d.tz })), nowMs);
  return p.phase === "after" ? 0 : days.length - (p.phase === "during" ? p.index : 0);
}

/** Today's date where this device is ("YYYY-MM-DD"), not in UTC. */
export const localDate = (nowMs = Date.now()) => dateInTz(nowMs, Intl.DateTimeFormat().resolvedOptions().timeZone);

export type StopStatus = "done" | "now" | "next" | "later" | "untimed";

export interface ScheduledStop {
  item: Item;
  start: number | null;
  end: number | null;
  status: StopStatus;
}

const span = (i: Item) => {
  const start = parseHM(i.startTime);
  return { start, end: start == null ? null : start + (i.durationMinutes ?? 30) };
};

/**
 * Each stop's status at `nowMin` (null = not this day: nothing is "now"; everything unvisited is
 * "later"). Visited stops are done; a timed stop is done once it has ended, "now" while it runs;
 * the first timed stop still to start is "next".
 */
export function dayStatus(items: Item[], nowMin: number | null): ScheduledStop[] {
  let nextGiven = false;
  return items.map((item) => {
    const { start, end } = span(item);
    let status: StopStatus;
    if (item.visited) status = "done";
    else if (start == null || end == null) status = "untimed";
    else if (nowMin == null) status = "later";
    else if (end <= nowMin) status = "done";
    else if (start <= nowMin) status = "now";
    else if (!nextGiven) status = "next";
    else status = "later";
    if (status === "next") nextGiven = true;
    return { item, start, end, status };
  });
}

/** When to set off for a stop starting at `startMin`, given the leg's travel time. */
export function leaveBy(startMin: number, legSeconds: number): number {
  return startMin - Math.ceil(legSeconds / 60);
}

/** A stop that keeps its time when the day runs late: locked, or made from a booking. */
export const isFixed = (i: Item) => i.locked || i.reservationId != null;

/** The stop "running late" starts from: the first unvisited, timed stop that hasn't ended yet. */
export function lateAnchor(items: Item[], nowMin: number): Item | null {
  return (
    items.find((i) => {
      if (i.visited || isFixed(i)) return false;
      const { end } = span(i);
      return end != null && end > nowMin;
    }) ?? null
  );
}

export type PushResult =
  | { ok: true; updates: { id: string; patch: { startTime: string } }[]; stoppedAt: Item | null }
  | { ok: false; reason: "pastMidnight" | "nothing" };

/**
 * Move the anchor stop and every later timed stop by `minutes` (negative = earlier), up to the
 * first fixed stop: that one and the stops after it keep their times (D86). Visited and untimed
 * stops are left alone. Refuses a push that would take a stop past midnight or before 00:00; a
 * note that would leave the day keeps its time instead.
 */
export function pushLater(items: Item[], anchorId: string, minutes: number): PushResult {
  const from = items.findIndex((i) => i.id === anchorId);
  if (from < 0 || minutes === 0) return { ok: false, reason: "nothing" };
  const updates: { id: string; patch: { startTime: string } }[] = [];
  let stoppedAt: Item | null = null;
  for (const i of items.slice(from)) {
    if (isFixed(i)) {
      stoppedAt = i;
      break;
    }
    const { start, end } = span(i);
    if (i.visited || start == null || end == null) continue;
    if (i.type === "note" && (start + minutes < 0 || start + minutes >= 24 * 60)) continue;
    if (start + minutes < 0 || (i.type !== "note" && end + minutes > 24 * 60)) return { ok: false, reason: "pastMidnight" };
    updates.push({ id: i.id, patch: { startTime: fmtHM(start + minutes) } });
  }
  return updates.length ? { ok: true, updates, stoppedAt } : { ok: false, reason: "nothing" };
}
