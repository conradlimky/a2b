/**
 * Street routes from OpenStreetMap's public OSRM server (FOSSGIS: free, keyless, worldwide) for
 * walking, cycling and driving. It has no public transport and no traffic. Its rules: at most one
 * request a second, light use, credit OpenStreetMap and link to "fix the map". So answers are kept
 * on the device, and whatever it can't answer falls back to the estimates.
 */
import { decodePolyline } from "@/lib/polyline";
import { haversineKm, type LatLng } from "@/lib/geo";
import { gentleSource } from "../gentle";
import { estimate, fareFor, mockRouting, packReady } from "./mock";
import type { RoutableMode, RouteRequest, RouteResult, RoutingProvider } from "./types";

const PROFILE: Partial<Record<RoutableMode, string>> = { walk: "foot", cycle: "bike", drive: "car" };
/** km in a straight line; farther than this nobody walks or cycles in one leg */
const REACH: Partial<Record<RoutableMode, number>> = { walk: 40, cycle: 100, drive: 1500 };
/** the router moves each end to the nearest street; past this many metres it's another place */
const SNAP = 400;
const source = gentleSource({ keep: "a2b-routes" });

interface Answer {
  code: string;
  routes?: { duration: number; distance: number; geometry: string }[];
  waypoints?: { distance: number }[];
  durations?: (number | null)[][];
}

const at = (p: LatLng) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`;
const url = (kind: "route" | "table", mode: RoutableMode, points: LatLng[], query: string) =>
  `https://routing.openstreetmap.de/routed-${PROFILE[mode]}/${kind}/v1/driving/${points.map(at).join(";")}?${query}`;
/** every bend, except on long drives, where nobody could see them */
const routeUrl = (r: RouteRequest) => url("route", r.mode, [r.from, r.to], `overview=${haversineKm(r.from, r.to) < 100 ? "full" : "simplified"}&geometries=polyline`);
const reachable = (a: LatLng, b: LatLng, mode: RoutableMode) => haversineKm(a, b) <= (REACH[mode] ?? -1);

function toResult(r: RouteRequest, a: Answer | null | undefined): RouteResult | null {
  const found = a?.routes?.[0];
  if (!found || a.waypoints?.some((w) => w.distance > SNAP)) return null;
  const { duration, distance } = found;
  return {
    seconds: Math.round(duration), meters: Math.round(distance), path: decodePolyline(found.geometry),
    fare: fareFor(r.from, r.mode, distance / 1000, duration / 60, r.departMinutes ?? null), steps: [], quality: "routed", provider: "osrm",
  };
}

export const osrmRouting: RoutingProvider = {
  id: "osrm",
  now: (r) => toResult(r, source.peek<Answer>(routeUrl(r))) ?? mockRouting.now(r),
  async route(r) {
    if (!reachable(r.from, r.to, r.mode)) return mockRouting.route(r);
    // the fare needs the city's pack: fetched alongside the route, not before it
    const [a, pack] = await Promise.all([source.ask<Answer>(routeUrl(r)), packReady(r)]);
    return { ...(toResult(r, a) ?? mockRouting.now(r)), ...((!a || !pack) && { retry: true as const }) };
  },
  async matrix(points, mode) {
    const near = points.length <= 40 && points.every((a) => points.every((b) => reachable(a, b, mode)));
    const table = near ? (await source.ask<Answer>(url("table", mode, points, "annotations=duration")))?.durations : null;
    return points.map((a, i) => points.map((b, j) => (i === j ? 0 : table?.[i]?.[j] ?? estimate(a, b, mode).seconds)));
  },
};
