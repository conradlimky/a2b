/**
 * Recommendations (M11): places from published guides for the same city and from the places
 * provider near the trip, minus anything already in the trip (same name, or within 60 m), ranked
 * by how many guides include them, then by distance from the trip's centre.
 */
import { haversineKm } from "@/lib/geo";
import type { GuideContent } from "./guides";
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
}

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
          s.lat != null && s.lng != null ? [{ name: s.name, kind: s.kind, lat: s.lat, lng: s.lng, address: s.address, source: g.title, notes: s.notes, hoursText: s.openingHoursText, closedWeekdays: s.closedWeekdays }] : [],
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
      continue;
    }
    const centre = b.trip.center;
    merged.set(key, {
      name: c.name, kind: c.kind, lat: c.lat, lng: c.lng, address: c.address, notes: c.notes,
      hours: c.hours, hoursText: c.hoursText, closedWeekdays: c.closedWeekdays,
      guides: c.source ? [c.source] : [],
      km: centre ? haversineKm(centre, c) : null,
    });
  }
  return [...merged.values()]
    .sort((x, y) => y.guides.length - x.guides.length || (x.km ?? 1e9) - (y.km ?? 1e9) || x.name.localeCompare(y.name))
    .slice(0, limit);
}
