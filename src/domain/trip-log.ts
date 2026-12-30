/**
 * The Trip Log's place index (D64): every place of interest on the itinerary, across all
 * plans, once each, with its visits, cost, booking state and notes. Pure.
 */
import { haversineKm } from "@/lib/geo";
import { bySortKey } from "@/lib/order";
import type { BookingStatus, Item, ItemKind, TripBundle } from "./types";

/** Categories shown in the log, in this order. */
export const LOG_KINDS: ItemKind[] = ["food", "cafe", "sight", "outdoor", "activity", "event", "shop", "night"];
/** Kinds that go in the collapsed "Left out of the log". */
export const LEFT_OUT: ItemKind[] = ["transit", "lodging", "other"];
/** Two stops of the same kind this close are one place. */
export const SAME_PLACE_KM = 0.06;

/** A category for a name with no kind yet (from the prototype's rules). */
export function guessKind(name: string): ItemKind {
  const n = name.toLowerCase();
  if (/^class\b|lecture|^meeting|^work\b/.test(n)) return "other";
  if (/check[ -]?in|check[ -]?out|^leave |^back at|^back to|hotel|hostel|airbnb|guesthouse|lodging/.test(n)) return "lodging";
  if (/caf[eé]|coffee|bakery|bread|brunch|tea ?house|dessert|patisserie/.test(n)) return "cafe";
  if (/airport|station\b|terminal|stn\b|exit \d|bus stop|trailhead|entrance|ferry|pier|port\b/.test(n) && !/lunch|dinner|breakfast|gukbap|restaurant/.test(n))
    return "transit";
  if (/bbq|restaurant|street food|noodle|kitchen|sikdang|galbi|gukbap|dinner|lunch|breakfast|chicken|pizza|ramen|ramyeon|sushi|bistro|grill|eatery|diner|skewer|yadon|samgyetang|food/.test(n))
    return "food";
  if (/\bbars?\b|\bpub\b|club|karaoke|noraebang|nightlife/.test(n)) return "night";
  if (/market|festival|christmas|lantern|bell-ringing|countdown|fair\b|concert|parade|facade/.test(n)) return "event";
  if (/\bmall\b|shopping|outlet|insadong|department store|\bstore\b|\bshop\b/.test(n)) return "shop";
  if (/park|lake|river|forest|mountain|peak|ridge|hike|trail|falls|beach|garden|bawi|\bsan\b|-san\b|valley|island/.test(n)) return "outdoor";
  if (/palace|museum|tower|temple|shrine|gate|village|plaza|ddp|gallery|monument|fortress|castle|bridge|design plaza/.test(n)) return "sight";
  return "activity";
}

/** Normalised name: lower case, letters (with their marks) and digits of any script, single spaces. */
export const nameKey = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

export interface LogVisit {
  itemId: string;
  dayId: string;
  /** 1-based day number */
  day: number;
  date: string | null;
  /** "" on a day with one plan, else "A", "B"… */
  plan: string;
  time: string | null;
}

export interface LogEntry {
  key: string;
  name: string;
  kind: ItemKind;
  itemIds: string[];
  visits: LogVisit[];
  /** sum of the instances' costs in the trip currency */
  cost: number;
  booking: BookingStatus;
  notes: string[];
  hours: string;
  /** index of the first day it appears on, for sorting by day */
  firstDay: number;
}

const RANK: Record<BookingStatus, number> = { todo: 2, booked: 1, none: 0 };

/** Places of interest and the stops left out, each once, in itinerary order. */
export function logEntries(b: TripBundle): { places: LogEntry[]; leftOut: LogEntry[] } {
  const places: LogEntry[] = [];
  const leftOut: LogEntry[] = [];
  const where = new Map<LogEntry, { lat: number; lng: number } | null>();
  bySortKey(b.days).forEach((d, di) => {
    const plans = bySortKey(b.plans.filter((p) => p.dayId === d.id)).sort((x, y) => Number(y.isPrimary) - Number(x.isPrimary));
    for (const p of plans)
      for (const it of bySortKey(b.items.filter((i) => i.dayPlanId === p.id))) {
        if (it.type !== "place") continue;
        const bucket = LEFT_OUT.includes(it.kind) ? leftOut : places;
        const at = it.lat != null && it.lng != null ? { lat: it.lat, lng: it.lng } : null;
        let e = bucket.find((x) => {
          if (x.key === nameKey(it.name)) return true;
          const xp = where.get(x);
          return x.kind === it.kind && !!xp && !!at && haversineKm(xp, at) < SAME_PLACE_KM;
        });
        if (!e) {
          e = { key: nameKey(it.name), name: it.name, kind: it.kind, itemIds: [], visits: [], cost: 0, booking: it.bookingStatus, notes: [], hours: "", firstDay: di };
          where.set(e, at);
          bucket.push(e);
        }
        add(e, it, { itemId: it.id, dayId: d.id, day: di + 1, date: d.date, plan: plans.length > 1 ? p.label : "", time: it.startTime }, b.trip.currency);
      }
  });
  return { places, leftOut };
}

function add(e: LogEntry, it: Item, v: LogVisit, currency: string) {
  e.itemIds.push(it.id);
  if (!e.visits.some((x) => x.dayId === v.dayId && x.plan === v.plan && x.time === v.time)) e.visits.push(v);
  if (it.cost && (it.costCurrency == null || it.costCurrency === currency)) e.cost += it.cost;
  // the state that still needs doing wins: any "to book" instance makes the place "to book"
  if (RANK[it.bookingStatus] > RANK[e.booking]) e.booking = it.bookingStatus;
  if (it.notes.trim() && !e.notes.includes(it.notes.trim())) e.notes.push(it.notes.trim());
  if (!e.hours && it.openingHoursText) e.hours = it.openingHoursText;
}

export type LogSort = "category" | "day" | "name";

/** Groups for display: by category (LOG_KINDS order), by first day, or one A–Z group. */
export function groupLog(entries: LogEntry[], sort: LogSort): { key: string; entries: LogEntry[] }[] {
  if (sort === "name") return [{ key: "all", entries: [...entries].sort((a, b) => a.name.localeCompare(b.name)) }];
  if (sort === "day") {
    const by = new Map<number, LogEntry[]>();
    for (const e of entries) by.set(e.firstDay, [...(by.get(e.firstDay) ?? []), e]);
    return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([d, es]) => ({ key: `day:${d + 1}`, entries: es }));
  }
  return LOG_KINDS.map((k) => ({ key: k, entries: entries.filter((e) => e.kind === k) })).filter((g) => g.entries.length);
}
