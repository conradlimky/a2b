import { cityAt, cityPackAt, loadPackAt } from "@/city-packs";
import { haversineKm, routeKey, type LatLng } from "@/lib/geo";
import type { RoutableMode, RouteRequest, RouteResult, RoutingProvider } from "./types";
import { DETOUR, usualMinutes } from "./usual";

export function fareFor(from: LatLng, mode: RoutableMode, km: number, minutes: number, departMinutes: number | null): number | null {
  if (mode === "walk") return 0;
  const fares = cityPackAt(from)?.fares;
  if (!fares) return null;
  return (mode === "transit" ? fares.transit?.(km) : mode === "drive" ? fares.taxi?.(km, departMinutes) : fares.cycle?.(minutes)) ?? null;
}

export function estimate(from: LatLng, to: LatLng, mode: RoutableMode, departMinutes: number | null = null): RouteResult {
  const straight = haversineKm(from, to);
  const km = straight * DETOUR;
  const minutes = usualMinutes(mode, straight);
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
 * Waits for the pack a journey's fares and known routes come from (walking has neither). False:
 * there is one but it couldn't be fetched, so whatever is answered now is worth asking for again.
 */
export async function packReady(r: RouteRequest): Promise<boolean> {
  if (r.mode === "walk" || !cityAt(r.from)) return true;
  return !!(await loadPackAt(r.from));
}

/**
 * Zero-key routing: stored real transit routes from the city pack when the pair is known
 * (Seoul: 64 routes read from Kakao Map), otherwise the usual time for the distance.
 */
export const mockRouting: RoutingProvider = {
  id: "mock",
  now: (r) => known(r) ?? estimate(r.from, r.to, r.mode, r.departMinutes),
  route: async (r) => ((await packReady(r)) ? mockRouting.now(r) : { ...mockRouting.now(r), retry: true }),
  async matrix(points, mode) {
    return points.map((a) => points.map((b) => (a === b ? 0 : estimate(a, b, mode).seconds)));
  },
};
