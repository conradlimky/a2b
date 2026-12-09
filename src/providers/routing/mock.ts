import { cityPackAt } from "@/city-packs";
import { haversineKm, routeKey, type LatLng } from "@/lib/geo";
import type { RoutableMode, RouteResult, RoutingProvider } from "./types";

/** Average door-to-door speeds (km/h), as in the prototype. */
export const SPEED_KMH: Record<RoutableMode, number> = { walk: 4.5, cycle: 14, transit: 20, drive: 35 };
/** Streets are longer than straight lines. */
export const DETOUR = 1.3;

export function estimate(from: LatLng, to: LatLng, mode: RoutableMode, departMinutes: number | null = null): RouteResult {
  const km = haversineKm(from, to) * DETOUR;
  const minutes = (km / SPEED_KMH[mode]) * 60;
  const city = cityPackAt(from);
  const fare =
    mode === "walk" ? 0 : !city?.fares ? null : mode === "transit" ? city.fares.transit(km) : mode === "drive" ? city.fares.taxi(km, departMinutes) : city.fares.cycle(minutes);
  return {
    seconds: Math.round(minutes * 60),
    meters: Math.round(km * 1000),
    path: [
      [from.lat, from.lng],
      [to.lat, to.lng],
    ],
    fare,
    steps: [],
    quality: "estimate",
    provider: "mock",
  };
}

/**
 * Zero-key routing: stored real transit routes from the city pack when the pair is known
 * (Seoul: 62 routes read from Kakao Map), otherwise straight line × 1.3 at average speed.
 */
export const mockRouting: RoutingProvider = {
  id: "mock",
  async route({ from, to, mode, departMinutes = null }) {
    if (mode === "transit") {
      const known = cityPackAt(from)?.routes[routeKey(from, to)];
      if (known)
        return {
          seconds: known.minutes * 60,
          meters: Math.round(known.km * 1000),
          path: [
            [from.lat, from.lng],
            [to.lat, to.lng],
          ],
          fare: known.fare,
          steps: known.steps,
          quality: "known",
          provider: "city-pack",
        };
    }
    return estimate(from, to, mode, departMinutes);
  },
  async matrix(points, mode) {
    return points.map((a) => points.map((b) => (a === b ? 0 : estimate(a, b, mode).seconds)));
  },
};
