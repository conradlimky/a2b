/**
 * Street routes from OpenStreetMap's public OSRM server (FOSSGIS: free, keyless, worldwide) for
 * walking, cycling and driving. It has no public transport and no traffic. Its rules: at most one
 * request a second, light use, credit OpenStreetMap and link to "fix the map". So answers are kept
 * on the device, and whatever it can't answer falls back to the estimates.
 */
import { decodePolyline } from "@/lib/polyline";
import { haversineKm, type LatLng } from "@/lib/geo";
import { estimate, fareFor, mockRouting } from "./mock";
import type { RoutableMode, RouteRequest, RouteResult, RoutingProvider } from "./types";

const PROFILE: Partial<Record<RoutableMode, string>> = { walk: "foot", cycle: "bike", drive: "car" };
/** km in a straight line; farther than this nobody walks or cycles in one leg */
const REACH: Partial<Record<RoutableMode, number>> = { walk: 40, cycle: 100, drive: 1500 };
/** the router moves each end to the nearest street; past this many metres it's another place */
const SNAP = 400;
const GAP_MS = 1100;
const REST_MS = 60_000;
/** also in `KEEP` in public/sw.js */
const STORE = "a2b-routes";

interface Answer {
  code: string;
  routes?: { duration: number; distance: number; geometry: string }[];
  waypoints?: { distance: number }[];
  durations?: (number | null)[][];
}

const ready = new Map<string, Answer>();
const asking = new Map<string, Promise<Answer | null>>();
let turn: Promise<unknown> = Promise.resolve();
let restUntil = 0;

const at = (p: LatLng) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`;
const url = (kind: "route" | "table", mode: RoutableMode, points: LatLng[], query: string) =>
  `https://routing.openstreetmap.de/routed-${PROFILE[mode]}/${kind}/v1/driving/${points.map(at).join(";")}?${query}`;
/** every bend, except on long drives, where nobody could see them */
const routeUrl = (r: RouteRequest) => url("route", r.mode, [r.from, r.to], `overview=${haversineKm(r.from, r.to) < 100 ? "full" : "simplified"}&geometries=polyline`);
const reachable = (a: LatLng, b: LatLng, mode: RoutableMode) => haversineKm(a, b) <= (REACH[mode] ?? 0);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const store = () => (typeof caches === "undefined" ? null : caches.open(STORE).catch(() => null));

async function fromServer(u: string): Promise<Answer | null> {
  if (Date.now() < restUntil) return null;
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(8000) });
    // 400 = no such route, which is an answer worth keeping
    if (!r.ok && r.status !== 400) throw new Error(String(r.status));
    const copy = r.ok ? r.clone() : null;
    const a = (await r.json()) as Answer;
    if (copy) await (await store())?.put(u, copy).catch(() => {});
    return a;
  } catch {
    // offline or refused: leave it alone for a while instead of failing leg by leg
    restUntil = Date.now() + REST_MS;
    return null;
  }
}

function ask(u: string): Promise<Answer | null> {
  const known = ready.get(u);
  if (known) return Promise.resolve(known);
  let p = asking.get(u);
  if (!p) {
    p = (async () => {
      const kept = await (await store())?.match(u).catch(() => undefined);
      let a = kept ? ((await kept.json()) as Answer) : null;
      if (!a) {
        const mine = turn.then(() => fromServer(u));
        turn = mine.then((got) => (got ? wait(GAP_MS) : undefined));
        a = await mine;
      }
      if (a) ready.set(u, a);
      return a;
    })().finally(() => asking.delete(u));
    asking.set(u, p);
  }
  return p;
}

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
  now: (r) => toResult(r, ready.get(routeUrl(r))) ?? mockRouting.now(r),
  async route(r) {
    const a = reachable(r.from, r.to, r.mode) ? await ask(routeUrl(r)) : null;
    return toResult(r, a) ?? mockRouting.route(r);
  },
  async matrix(points, mode) {
    const near = points.length <= 40 && points.every((a) => points.every((b) => reachable(a, b, mode)));
    const table = near ? (await ask(url("table", mode, points, "annotations=duration")))?.durations : null;
    return points.map((a, i) => points.map((b, j) => (i === j ? 0 : table?.[i]?.[j] ?? estimate(a, b, mode).seconds)));
  },
};
