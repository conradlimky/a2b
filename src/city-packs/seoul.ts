/**
 * Seoul city pack, from the A2B prototype's verified reference data (winter 2026–27):
 * holidays, multi-source rush hours, climate normals, crowd events, and 64 door-to-door
 * transit routes read from Kakao Map on 6 Dec 2026 (the two for 9 Jan on 20 Dec).
 */
import own from "@/seed/data/seoul-trip.json";
import raw from "./seoul.json";
import type { CityPack, CrowdEvent, KnownRoute, RouteStep, RushSource } from "./types";

type RawStep = [string, ...(string | number)[]];
const C = raw.CITY as unknown as {
  name: string;
  center: { lat: number; lng: number };
  radius: number;
  holidays: Record<string, string>;
  rush: { k: string; short: string; n: string; u: string; am: [number, number] | null; pm: [number, number] | null }[];
  normals: Record<string, { short: string; hi: number; lo: number }[]>;
  snowDays: Record<string, number>;
  events: { date: string; a: number; b: number; lat: number; lng: number; r: number; t: string; s: string; x: string; src: string[] }[];
  routes: Record<string, [number, number, number, number, RawStep[]]>;
  routeDate: string;
};

function step(s: RawStep): RouteStep {
  const [k, ...r] = s;
  switch (k) {
    case "w":
      return { kind: "walk", minutes: Number(r[0]), metres: Number(r[1]) };
    case "s":
    case "b":
      return { kind: k === "s" ? "subway" : "bus", line: String(r[0]), from: String(r[1]), to: String(r[2]), minutes: Number(r[3]), stops: Number(r[4]) };
    case "x":
      return { kind: "intercity", label: String(r[0]), from: String(r[1]), to: String(r[2]), minutes: Number(r[3]) };
    default:
      return { kind: "hike", minutes: Number(r[0]), text: String(r[1]) };
  }
}

const routes: Record<string, KnownRoute> = Object.fromEntries(
  Object.entries({ ...C.routes, ...(own.routes as unknown as typeof C.routes) }).map(([key, [minutes, fare, km, , steps]]) => [key, { minutes, fare, km, steps: steps.map(step) }]),
);

const rush: RushSource[] = C.rush.map((r) => ({ key: r.k, short: r.short, name: r.n, url: r.u, am: r.am, pm: r.pm }));

const events: CrowdEvent[] = C.events.map((e) => ({
  date: e.date,
  from: e.a,
  to: e.b,
  center: { lat: e.lat, lng: e.lng },
  radiusKm: e.r,
  title: e.t,
  short: e.s,
  detail: e.x,
  sources: e.src,
}));

/** Seoul Metro card fare (Oct 2025): ₩1,550 to 10 km, +₩100 per 5 km to 50 km, then +₩100 per 8 km. */
export const seoulTransitFare = (km: number) =>
  km <= 10 ? 1550 : km <= 50 ? 1550 + Math.ceil((km - 10) / 5) * 100 : 2350 + Math.ceil((km - 50) / 8) * 100;

export type TaxiBand = "day" | "night" | "late";
/** Seoul taxi meter bands: day; night 22–23 h and 02–04 h; late night 23–02 h (Seoul City). */
export function seoulTaxiBand(depart: number | null): { band: TaxiBand; base: number; step: number } {
  const h = depart == null ? 720 : ((depart % 1440) + 1440) % 1440;
  if (h >= 1380 || h < 120) return { band: "late", base: 6700, step: 140 };
  if (h >= 1320 || (h >= 120 && h < 240)) return { band: "night", base: 5800, step: 120 };
  return { band: "day", base: 4800, step: 100 };
}

/** Taxi meter: the band's base fare for 1.6 km, then one step per 131 m. */
export function seoulTaxiFare(km: number, depart: number | null): number {
  const b = seoulTaxiBand(depart);
  return Math.round((b.base + Math.ceil(Math.max(0, km * 1000 - 1600) / 131) * b.step) / 100) * 100;
}

/** Ttareungyi (Seoul's public bike): ₩1,000 per hour started. */
export const seoulBikeFare = (minutes: number) => Math.max(1, Math.ceil(minutes / 60)) * 1000;

export const seoul: CityPack = {
  id: "seoul",
  name: C.name,
  country: "KR",
  center: C.center,
  radiusKm: C.radius,
  timezone: "Asia/Seoul",
  currency: "KRW",
  holidays: C.holidays,
  rush,
  normals: Object.fromEntries(Object.entries(C.normals).map(([m, list]) => [Number(m), list.map((n) => ({ source: n.short, hi: n.hi, lo: n.lo }))])),
  snowDays: Object.fromEntries(Object.entries(C.snowDays).map(([m, v]) => [Number(m), v])),
  events,
  routes,
  routesCheckedOn: C.routeDate,
  // Seoul Metro: the last trains leave their terminals from about 23:30; varies by line
  lastTransit: 23 * 60 + 30,
  fares: {
    transit: seoulTransitFare,
    taxi: seoulTaxiFare,
    cycle: seoulBikeFare,
  },
  directions: "kakao",
};
