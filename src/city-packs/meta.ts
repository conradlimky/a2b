/** What is known about every pack without loading any (D124): which city a point is in, and its money. */
import { haversineKm, type LatLng } from "@/lib/geo";
import { PACK_META } from "./generated";
import type { PackMeta } from "./types";

export const packMeta = (id: string | null | undefined): PackMeta | null => (id ? PACK_META.find((m) => m.id === id) ?? null : null);

/** The city whose area holds a point: the nearest centre where two overlap (D127). */
export function cityAt(p: LatLng): PackMeta | null {
  let best: PackMeta | null = null;
  let near = Infinity;
  for (const m of PACK_META) {
    const km = haversineKm(p, m.center);
    if (km <= m.radiusKm && km < near) [best, near] = [m, km];
  }
  return best;
}

/** The currency of fares for journeys starting at one of these places (null: no pack there). */
export const fareCurrency = (places: { lat: number | null; lng: number | null }[]): string | null => {
  for (const { lat, lng } of places) {
    const city = lat != null && lng != null ? cityAt({ lat, lng }) : null;
    if (city) return city.currency;
  }
  return null;
};
