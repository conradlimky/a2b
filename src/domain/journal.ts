/**
 * Journal (M11): per-day entries, photos (resized in the browser), stops marked visited and the
 * route actually taken. The public journal (behind its own link) carries only these, never costs,
 * bookings, people or comments; Supabase builds the same shape in SQL (`public.public_journal`).
 */
import { bySortKey } from "@/lib/order";
import { dayColour } from "@/lib/colour";
import { addDays, parseHM } from "@/lib/time";
import type { Item, TripBundle } from "./types";

export interface JournalEntry {
  id: string;
  tripId: string;
  dayId: string;
  body: string;
  updatedAt: string;
}

export interface JournalPhoto {
  id: string;
  tripId: string;
  dayId: string;
  itemId: string | null;
  /** storage path (Supabase) or file key (fixture) */
  path: string;
  width: number;
  height: number;
  caption: string;
  createdAt: string;
}

export interface Journal {
  entries: JournalEntry[];
  photos: JournalPhoto[];
  /** set while the public journal link is on */
  shareToken: string | null;
}

export const MAX_ENTRY_CHARS = 20_000;
export const MAX_CAPTION_CHARS = 500;

/** What can change on a photo after it's added (M16): its caption, its day and the stop it's from. */
export interface PhotoPatch {
  caption?: string;
  itemId?: string | null;
  dayId?: string;
}
export const PHOTO_MAX_EDGE = 1600;
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

/** Scale (w, h) to fit within `max` on its longer edge, never enlarging. */
export function fitWithin(w: number, h: number, max = PHOTO_MAX_EDGE): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(w, h, 1));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

export interface RoutePoint {
  name: string;
  lat: number;
  lng: number;
  startTime: string | null;
}

const located = (i: Item): i is Item & { lat: number; lng: number } => i.lat != null && i.lng != null;
const point = (i: Item & { lat: number; lng: number }): RoutePoint => ({ name: i.name, lat: i.lat, lng: i.lng, startTime: i.startTime });

/**
 * The day as lived: visited stops from every plan (Plan B included), by start time; stops
 * without a time keep their plan's order after the timed ones.
 */
export function actualRoute(b: TripBundle, dayId: string): RoutePoint[] {
  const plans = bySortKey(b.plans.filter((p) => p.dayId === dayId)).sort((x, y) => Number(y.isPrimary) - Number(x.isPrimary));
  const visited = plans.flatMap((p) => bySortKey(b.items.filter((i) => i.dayPlanId === p.id && i.visited)));
  const keyed = visited.map((i, k) => ({ i, t: parseHM(i.startTime) ?? Infinity, k }));
  keyed.sort((a, c) => a.t - c.t || a.k - c.k);
  return keyed.map((x) => x.i).filter(located).map(point);
}

/** Plan A's route, for comparison. */
export function plannedRoute(b: TripBundle, dayId: string): RoutePoint[] {
  const a = b.plans.find((p) => p.dayId === dayId && p.isPrimary);
  return a ? bySortKey(b.items.filter((i) => i.dayPlanId === a.id)).filter(located).map(point) : [];
}

export interface PublicJournalDay {
  n: number;
  date: string | null;
  title: string;
  colour: string;
  body: string;
  planned: RoutePoint[];
  route: RoutePoint[];
  /** `stop`: the name of the stop it was taken at (M16), if set */
  photos: { id: string; url: string; width: number; height: number; caption: string; stop: string | null }[];
}
export interface PublicJournal {
  title: string;
  destinationLabel: string;
  days: PublicJournalDay[];
}

/** Days with something to show: an entry, a photo or a visited stop. */
export const dayHasJournal = (d: Pick<PublicJournalDay, "body" | "route" | "photos">) =>
  d.body.trim() !== "" || d.route.length > 0 || d.photos.length > 0;

/** The public journal from a trip and its journal (fixture; Supabase builds it in SQL). Photo URLs come from `url`. */
export function publicJournal(b: TripBundle, j: Journal, url: (p: JournalPhoto) => string): PublicJournal {
  const days = bySortKey(b.days);
  return {
    title: b.trip.title,
    destinationLabel: b.trip.destinationLabel,
    days: days
      .map((d, k): PublicJournalDay => ({
        n: k + 1,
        date: d.date ?? (b.trip.startDate ? addDays(b.trip.startDate, k) : null),
        title: d.title,
        colour: dayColour(d),
        body: j.entries.find((e) => e.dayId === d.id)?.body ?? "",
        planned: plannedRoute(b, d.id),
        route: actualRoute(b, d.id),
        photos: j.photos
          .filter((p) => p.dayId === d.id)
          .sort((x, y) => x.createdAt.localeCompare(y.createdAt))
          .map((p) => ({ id: p.id, url: url(p), width: p.width, height: p.height, caption: p.caption, stop: b.items.find((i) => i.id === p.itemId)?.name ?? null })),
      }))
      .filter(dayHasJournal),
  };
}
