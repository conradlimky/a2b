/**
 * Pure booking logic shared by both backends: wall-clock times in each endpoint's time zone,
 * lodging nights, and the itinerary entries a booking adds (check-in/out, departure/arrival).
 */
import { bySortKey, keyBetween } from "@/lib/order";
import { addDays, daysBetween, zonedToUtc } from "@/lib/time";
import type { ItemUpdate } from "./plan-ops";
import type { Item, ItemKind, Reservation, ReservationType, TripBundle } from "./types";

const date = (wall: string | null) => (wall ? wall.slice(0, 10) : null);
const time = (wall: string | null) => (wall && wall.length >= 16 ? wall.slice(11, 16) : null);

/** Epoch ms of a booking's start or end, read in that endpoint's zone. */
export function instant(r: Reservation, end = false, fallbackTz = "UTC"): number | null {
  const wall = end ? r.endAt : r.startAt;
  if (!wall) return null;
  return zonedToUtc(wall.slice(0, 10), time(wall) ?? "00:00", (end ? r.endTz : r.startTz) ?? fallbackTz);
}

/** "Asia/Tokyo" → "Tokyo" */
export const tzCity = (tz: string | null) => (tz ? tz.split("/").pop()!.replace(/_/g, " ") : "");

export interface Endpoint {
  date: string;
  time: string | null;
  /** code ("SIN"), else name, else the zone's city */
  place: string;
  tz: string | null;
}

export interface ZoneSpan {
  /** null for an arrival-only booking (a connecting flight whose departure isn't known) */
  from: Endpoint | null;
  to: Endpoint | null;
  /** calendar days between the two local dates: +1 = arrives the next day (local), −1 = the day before */
  dayOffset: number;
  /** real duration, minutes (null without an end) */
  minutes: number | null;
  /** the endpoints are in different zones */
  crossZone: boolean;
}

export function zoneSpan(r: Reservation, fallbackTz = "UTC"): ZoneSpan | null {
  const d0 = date(r.startAt);
  const d1 = date(r.endAt);
  if (!d0 && !d1) return null;
  const from: Endpoint | null = !d0 ? null : {
    date: d0,
    time: time(r.startAt),
    place: r.details.fromCode || r.details.fromName || tzCity(r.startTz),
    tz: r.startTz,
  };
  const to: Endpoint | null = d1
    ? { date: d1, time: time(r.endAt), place: r.details.toCode || r.details.toName || tzCity(r.endTz), tz: r.endTz }
    : null;
  const a = instant(r, false, fallbackTz);
  const b = instant(r, true, fallbackTz);
  return {
    from,
    to,
    dayOffset: d0 && d1 ? daysBetween(d0, d1) : 0,
    minutes: a != null && b != null ? Math.round((b - a) / 60000) : null,
    crossZone: !!from && !!to && !!r.startTz && !!r.endTz && r.startTz !== r.endTz,
  };
}

// ---------- lodging ----------

/** Nights of a stay: check-in date up to the day before check-out. */
export function nights(r: Reservation): string[] {
  const a = date(r.startAt);
  const b = date(r.endAt);
  if (r.type !== "lodging" || !a || !b) return [];
  const n = daysBetween(a, b);
  return Array.from({ length: Math.max(0, n) }, (_, k) => addDays(a, k));
}

export interface Stay {
  reservation: Reservation;
  /** 1-based */
  night: number;
  of: number;
  checkIn: boolean;
}

/** Where everyone sleeps on `day` (a night of a stay), and which stays end that morning. */
export function staysOn(reservations: Reservation[], day: string) {
  const sleeping: Stay[] = [];
  const checkOut: Reservation[] = [];
  for (const r of reservations) {
    if (r.type !== "lodging") continue;
    const ns = nights(r);
    const k = ns.indexOf(day);
    if (k >= 0) sleeping.push({ reservation: r, night: k + 1, of: ns.length, checkIn: k === 0 });
    if (date(r.endAt) === day) checkOut.push(r);
  }
  return { sleeping, checkOut };
}

// ---------- itinerary entries made from a booking ----------

const KIND: Record<ReservationType, ItemKind> = {
  flight: "transit",
  train: "transit",
  bus: "transit",
  ferry: "transit",
  car_rental: "transit",
  lodging: "lodging",
  restaurant: "food",
  activity: "activity",
  other: "other",
};

/** Types whose end is a separate moment worth its own entry (check-out, arrival, drop-off). */
const HAS_END: ReservationType[] = ["lodging", "flight", "train", "bus", "ferry", "car_rental"];

interface Event {
  role: "start" | "end";
  date: string;
  time: string | null;
  duration: number | null;
}

function events(r: Reservation): Event[] {
  const out: Event[] = [];
  const s = date(r.startAt);
  const e = date(r.endAt);
  const span = zoneSpan(r);
  if (s) {
    // a same-day stop with an end (dinner 19:00–21:00) is one entry with a length
    const oneEntry = !HAS_END.includes(r.type) || (r.type !== "lodging" && e === s);
    out.push({ role: "start", date: s, time: time(r.startAt), duration: oneEntry && span?.minutes ? span.minutes : null });
    if (e && !oneEntry) out.push({ role: "end", date: e, time: time(r.endAt), duration: null });
  } else if (e) out.push({ role: "end", date: e, time: time(r.endAt), duration: null });
  return out;
}

/** Plan A of the trip day on `date`, if the trip has that date. */
function planOn(b: TripBundle, d: string): string | null {
  const days = bySortKey(b.days);
  const k = days.findIndex((x, i) => (x.date ?? (b.trip.startDate ? addDays(b.trip.startDate, i) : null)) === d);
  if (k < 0) return null;
  return b.plans.find((p) => p.dayId === days[k].id && p.isPrimary)?.id ?? null;
}

/** Key that puts a timed entry before the first later-timed item of the plan (else at the end). */
function timedKey(b: TripBundle, planId: string, t: string | null, except: string | null): string {
  const its = bySortKey(b.items.filter((i) => i.dayPlanId === planId && i.id !== except));
  const at = t ? its.findIndex((i) => i.startTime != null && i.startTime > t) : -1;
  const k = at < 0 ? its.length : at;
  return keyBetween(its[k - 1]?.sortKey ?? null, its[k]?.sortKey ?? null);
}

export interface BookingSync {
  add: Item[];
  update: ItemUpdate[];
  remove: string[];
}

/**
 * The item changes that keep a booking's itinerary entries in step with it: one entry per event
 * whose date is a trip day; moved to the right day when dates change; removed when they leave
 * the trip. `enabled = false` removes them all.
 */
export function syncBookingItems(b: TripBundle, r: Reservation, newId: () => string, enabled = true): BookingSync {
  const out: BookingSync = { add: [], update: [], remove: [] };
  const linked = b.items.filter((i) => i.reservationId === r.id);
  const evs = enabled ? events(r) : [];
  for (const ev of evs) {
    const planId = planOn(b, ev.date);
    const have = linked.find((i) => i.reservationRole === ev.role);
    if (!planId) {
      if (have) out.remove.push(have.id);
      continue;
    }
    if (!have) {
      out.add.push({
        id: newId(),
        tripId: b.trip.id,
        dayPlanId: planId,
        listId: null,
        type: "reservation_ref",
        kind: KIND[r.type],
        placeId: null,
        placeRef: null,
        name: r.title,
        lat: r.type === "lodging" ? r.lat : null,
        lng: r.type === "lodging" ? r.lng : null,
        address: r.details.address ?? "",
        approx: false,
        sortKey: timedKey(b, planId, ev.time, null),
        startTime: ev.time,
        durationMinutes: ev.duration,
        notes: "",
        cost: null,
        costCurrency: null,
        urls: [],
        bookingStatus: "booked",
        travelModeToNext: "transit",
        openingHoursText: "",
        closedWeekdays: [],
        locked: true,
        visited: false,
        reservationId: r.id,
        reservationRole: ev.role,
      });
      continue;
    }
    const patch: ItemUpdate["patch"] = {};
    if (have.dayPlanId !== planId) {
      patch.dayPlanId = planId;
      patch.listId = null;
      patch.sortKey = timedKey(b, planId, ev.time, have.id);
    }
    if (have.startTime !== ev.time) patch.startTime = ev.time;
    if (have.durationMinutes !== ev.duration) patch.durationMinutes = ev.duration;
    if (have.name !== r.title) patch.name = r.title;
    if (Object.keys(patch).length) out.update.push({ id: have.id, patch });
  }
  for (const i of linked) if (!evs.some((e) => e.role === i.reservationRole)) out.remove.push(i.id);
  return out;
}

/** Apply a booking save to a bundle (fixture backend and the optimistic cache). */
export function applyBooking(b: TripBundle, r: Reservation, s: BookingSync): TripBundle {
  const upd = new Map(s.update.map((u) => [u.id, u.patch]));
  const gone = new Set(s.remove);
  const exists = b.reservations.some((x) => x.id === r.id);
  return {
    ...b,
    reservations: exists ? b.reservations.map((x) => (x.id === r.id ? r : x)) : [...b.reservations, r],
    items: [
      ...b.items.filter((i) => !gone.has(i.id)).map((i) => (upd.has(i.id) ? { ...i, ...upd.get(i.id) } : i)),
      ...s.add,
    ],
  };
}

export function withoutBooking(b: TripBundle, id: string): TripBundle {
  return {
    ...b,
    reservations: b.reservations.filter((r) => r.id !== id),
    items: b.items.filter((i) => i.reservationId !== id),
    attachments: b.attachments.filter((a) => a.reservationId !== id),
  };
}

/** Bookings in time order (undated last). */
export const byStart = (rs: Reservation[], tz: string) => {
  const at = (r: Reservation) => instant(r, false, tz) ?? instant(r, true, tz) ?? Infinity;
  return [...rs].sort((a, b) => at(a) - at(b));
};

/** Items still to book, in trip order. */
export const toBook = (b: TripBundle) => b.items.filter((i) => i.bookingStatus === "todo");
