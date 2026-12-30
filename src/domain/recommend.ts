/**
 * Recommendations (M11): places from published guides for the same city and from the places
 * provider near the trip, minus anything already in the trip (same name, or within 60 m), ranked
 * by how many guides include them, then by distance from the trip's centre.
 */
import { haversineKm } from "@/lib/geo";
import type { GuideContent } from "./guides";
import { closedDays, hoursText, type NewPlace } from "./item-ops";
import { nameKey, SAME_PLACE_KM } from "./trip-log";
import type { ItemKind, TripBundle } from "./types";
import type { OpeningHours } from "@/providers/places/types";

export interface Candidate {
  name: string;
  kind: ItemKind;
  lat: number;
  lng: number;
  address: string;
  /** guide titles that include it ("" = from the places provider) */
  source: string;
  notes?: string;
  /** structured hours from the places provider */
  hours?: OpeningHours | null;
  /** free-text hours from a guide stop, e.g. "08:00–22:00" */
  hoursText?: string;
  closedWeekdays?: number[];
  /** what a stop made from it keeps, so its hours and details can be looked up again */
  placeRef?: string | null;
  /** the place's own usual visit, where a city pack knows it */
  minutes?: number;
}

/** The stop an idea becomes: its place link, hours and closed days go with it. */
export const candidateToPlace = (c: Omit<Candidate, "source">): NewPlace => ({
  name: c.name, lat: c.lat, lng: c.lng, address: c.address, kind: c.kind, placeRef: c.placeRef ?? null,
  openingHoursText: c.hoursText || hoursText(c.hours ?? null),
  closedWeekdays: c.closedWeekdays?.length ? c.closedWeekdays : closedDays(c.hours ?? null),
});

export interface Recommendation extends Omit<Candidate, "source"> {
  guides: string[];
  km: number | null;
}

/** Every located stop of the guides, tagged with the guide's title. */
export const guideCandidates = (guides: GuideContent[]): Candidate[] =>
  guides.flatMap((g) =>
    g.days.flatMap((d) =>
      d.plans.flatMap((p) =>
        p.stops.flatMap((s) =>
          s.lat != null && s.lng != null ? [{ name: s.name, kind: s.kind, lat: s.lat, lng: s.lng, address: s.address, source: g.title, notes: s.notes, hoursText: s.openingHoursText, closedWeekdays: s.closedWeekdays, placeRef: s.placeRef }] : [],
        ),
      ),
    ),
  );

export function recommend(b: TripBundle, candidates: Candidate[], limit = 12): Recommendation[] {
  const taken = (c: Candidate) =>
    b.items.some((i) => nameKey(i.name) === nameKey(c.name) || (i.lat != null && i.lng != null && haversineKm(i as { lat: number; lng: number }, c) <= SAME_PLACE_KM));
  const merged = new Map<string, Recommendation>();
  for (const c of candidates) {
    if (taken(c)) continue;
    const key = nameKey(c.name);
    const near = [...merged.values()].find((r) => nameKey(r.name) === key || haversineKm(r, c) <= SAME_PLACE_KM);
    if (near) {
      if (c.source && !near.guides.includes(c.source)) near.guides.push(c.source);
      if (!near.notes && c.notes) near.notes = c.notes;
      // a guide's stop often has no hours; the same place from the provider does (a neighbour's aren't its own)
      if (nameKey(near.name) !== key) continue;
      if (!near.hours?.periods.length && !near.hoursText && !near.closedWeekdays?.length) Object.assign(near, { hours: c.hours, hoursText: c.hoursText, closedWeekdays: c.closedWeekdays });
      near.minutes ??= c.minutes;
      near.placeRef ??= c.placeRef;
      continue;
    }
    const centre = b.trip.center;
    merged.set(key, {
      name: c.name, kind: c.kind, lat: c.lat, lng: c.lng, address: c.address, notes: c.notes,
      hours: c.hours, hoursText: c.hoursText, closedWeekdays: c.closedWeekdays, placeRef: c.placeRef, minutes: c.minutes,
      guides: c.source ? [c.source] : [],
      km: centre ? haversineKm(centre, c) : null,
    });
  }
  return [...merged.values()]
    .sort((x, y) => y.guides.length - x.guides.length || (x.km ?? 1e9) - (y.km ?? 1e9) || x.name.localeCompare(y.name))
    .slice(0, limit);
}
