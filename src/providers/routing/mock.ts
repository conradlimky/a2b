import { cityPackAt } from "@/city-packs";
import { haversineKm, routeKey, type LatLng } from "@/lib/geo";
import { SPEED_KMH, type RoutableMode, type RouteRequest, type RouteResult, type RoutingProvider } from "./types";

export { SPEED_KMH };
/** Streets are longer than straight lines. */
export const DETOUR = 1.3;

export function fareFor(from: LatLng, mode: RoutableMode, km: number, minutes: number, departMinutes: number | null): number | null {
  if (mode === "walk") return 0;
  const fares = cityPackAt(from)?.fares;
  if (!fares) return null;
  return mode === "transit" ? fares.transit(km) : mode === "drive" ? fares.taxi(km, departMinutes) : fares.cycle(minutes);
}

export function estimate(from: LatLng, to: LatLng, mode: RoutableMode, departMinutes: number | null = null): RouteResult {
  const km = haversineKm(from, to) * DETOUR;
  const minutes = (km / SPEED_KMH[mode]) * 60;
  return {
    seconds: Math.round(minutes * 60),
    meters: Math.round(km * 1000),
    path: [
      [from.lat, from.lng],
      [to.lat, to.lng],
    ],
    fare: fareFor(from, mode, km, minutes, departMinutes),
    steps: [],
    quality: "estimate",
    provider: "mock",
  };
}

function known({ from, to, mode }: RouteRequest): RouteResult | null {
  const r = mode === "transit" ? cityPackAt(from)?.routes[routeKey(from, to)] : undefined;
  if (!r) return null;
  return {
    seconds: r.minutes * 60,
    meters: Math.round(r.km * 1000),
    path: [
      [from.lat, from.lng],
      [to.lat, to.lng],
    ],
    fare: r.fare,
    steps: r.steps,
    quality: "known",
    provider: "city-pack",
  };
}

/**
 * Zero-key routing: stored real transit routes from the city pack when the pair is known
 * (Seoul: 64 routes read from Kakao Map), otherwise straight line × 1.3 at average speed.
 */
export const mockRouting: RoutingProvider = {
  id: "mock",
  now: (r) => known(r) ?? estimate(r.from, r.to, r.mode, r.departMinutes),
  route: async (r) => mockRouting.now(r),
  async matrix(points, mode) {
    return points.map((a) => points.map((b) => (a === b ? 0 : estimate(a, b, mode).seconds)));
  },
};
