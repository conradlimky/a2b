/**
 * Pure traffic rules shared by the day graph, leg flags and warnings (D66, D67): weekday rush
 * windows from the city pack's multi-source consensus, and crowd events.
 */
import type { CityPack, CrowdEvent } from "@/city-packs/types";
import { haversineKm, type LatLng } from "@/lib/geo";

const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

/** How many sources agree for a consensus window: more than half, rounded up. */
export const rushQuorum = (city: CityPack) => Math.ceil(city.rush.length / 2);

/** Sources that put `minute` (after local midnight) inside their morning or evening rush. */
export function rushCount(city: CityPack, minute: number): number {
  let n = 0;
  for (const s of city.rush) for (const w of [s.am, s.pm]) if (w && w[0] <= minute && minute < w[1]) n++;
  return n;
}

/** Windows where at least `quorum` sources agree, merged, in 5-minute steps: [start, end). */
export function rushWindows(city: CityPack | null, quorum = city ? rushQuorum(city) : 1): [number, number][] {
  if (!city?.rush.length) return [];
  const out: [number, number][] = [];
  for (let m = 0; m < 1440; m += 5) {
    if (rushCount(city, m) < quorum) continue;
    const last = out.at(-1);
    if (last && last[1] === m) last[1] = m + 5;
    else out.push([m, m + 5]);
  }
  return out;
}

export type DayKind = { commute: true } | { commute: false; why: "weekend" | "holiday"; holiday?: string };

/** Weekends and public holidays have no commuter rush; every other day does (31 Dec included). */
export function commuterDay(city: CityPack | null, date: string | null): DayKind {
  if (!date) return { commute: false, why: "weekend" };
  const holiday = city?.holidays[date];
  if (holiday) return { commute: false, why: "holiday", holiday };
  const wd = weekday(date);
  return wd === 0 || wd === 6 ? { commute: false, why: "weekend" } : { commute: true };
}

/** Rush windows for that day: none on weekends and holidays. */
export const rushOn = (city: CityPack | null, date: string | null) =>
  commuterDay(city, date).commute ? rushWindows(city) : [];

type Spot = { lat: number | null; lng: number | null };
/** Where a day or a leg is, for `eventsOn`: the stops that have a place on the map. */
export const spots = (items: Spot[]): LatLng[] => items.flatMap((i) => (i.lat != null && i.lng != null ? [{ lat: i.lat, lng: i.lng }] : []));

/** An event reaches whoever has a spot inside its area; with no spots at all, the whole city counts. */
export const eventNear = (e: CrowdEvent, near: LatLng[]) => !near.length || near.some((p) => haversineKm(p, e.center) <= e.radiusKm);

/**
 * Crowd events on `date`, plus the tail of yesterday's events that run past midnight (shifted to
 * today's clock). `near`: only those whose area holds one of these spots.
 */
export function eventsOn(city: CityPack | null, date: string | null, near: LatLng[] = []): CrowdEvent[] {
  if (!city || !date) return [];
  const prev = new Date(`${date}T12:00:00Z`);
  prev.setUTCDate(prev.getUTCDate() - 1);
  const y = prev.toISOString().slice(0, 10);
  return [
    ...city.events.filter((e) => e.date === y && e.to > 1440).map((e) => ({ ...e, from: 0, to: e.to - 1440 })),
    ...city.events.filter((e) => e.date === date),
  ].filter((e) => eventNear(e, near));
}

/** The event (if any) whose window holds `minute` on `date`. */
export const eventAt = (city: CityPack | null, date: string | null, minute: number, near: LatLng[] = []) =>
  eventsOn(city, date, near).find((e) => e.from <= minute && minute < e.to) ?? null;

/** What a leg leaving `from` at `depart` runs into: the weekday rush and/or a crowd event around it. */
export function legTraffic(city: CityPack | null, date: string | null, depart: number | null, from?: LatLng) {
  if (depart == null) return { rush: false, event: null };
  return {
    rush: rushOn(city, date).some(([a, b]) => a <= depart && depart < b),
    event: eventAt(city, date, depart, from ? [from] : []),
  };
}
