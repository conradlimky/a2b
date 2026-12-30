/** Turns a pack's data file into the `CityPack` the app reads. Pure; the only place that knows both shapes. */
import { cityFares } from "./fares";
import type { CityPack, ClimateNormal, CountryGuide, KnownRoute, PackData, RawRoute, RouteStep } from "./types";

function step(s: RawRoute[4][number]): RouteStep {
  const [k, ...r] = s;
  switch (k) {
    case "w":
      return { kind: "walk", minutes: Number(r[0]), metres: Number(r[1]) };
    case "s":
    case "b":
      return { kind: k === "s" ? "subway" : "bus", line: String(r[0]), from: String(r[1]), to: String(r[2]), minutes: Number(r[3]), stops: Number(r[4]) };
    case "x":
      // a sixth value "train" marks a rail service; without it the step is a coach
      return { kind: "intercity", label: String(r[0]), from: String(r[1]), to: String(r[2]), minutes: Number(r[3]), ...(r[4] === "train" ? { mode: "train" as const } : {}) };
    default:
      return { kind: "hike", minutes: Number(r[0]), text: String(r[1]) };
  }
}

const route = ([minutes, fare, km, , steps]: RawRoute): KnownRoute => ({ minutes, fare, km, steps: steps.map(step) });

/**
 * `guide` is the country's (its public holidays come first, the city's own on top, D131);
 * `ownRoutes` are looked-up routes kept outside the pack (D113).
 */
export function buildCityPack(data: PackData, guide: CountryGuide | null, ownRoutes: Record<string, RawRoute> = {}): CityPack {
  const normals: Record<number, ClimateNormal[]> = {};
  for (const n of data.normals ?? []) {
    for (const [month, v] of Object.entries(n.months ?? {})) {
      (normals[Number(month)] ??= []).push({ source: n.short, label: n.name, hi: v.hi, lo: v.lo, wetDays: v.wetDays ?? null, snowDays: v.snowDays ?? null });
    }
  }
  // until every country has its guide, Korea's map app is the one thing known without it
  const mapApp = guide?.mapApp ?? (data.countryCode === "KR" ? "kakao" : "google");
  return {
    id: data.id,
    name: data.name,
    country: data.countryCode,
    center: data.center,
    radiusKm: data.radiusKm,
    timezone: data.timezone,
    currency: data.currency,
    areas: data.areas ?? [],
    holidays: { ...guide?.holidays?.dates, ...data.holidays?.dates },
    rush: (data.rush ?? []).map((r) => ({ key: r.key, short: r.short, name: r.name, url: r.source?.url ?? null, am: r.am, pm: r.pm })),
    normals,
    blossomMonths: data.blossomMonths?.months ?? [],
    events: (data.events ?? []).map((e) => ({
      date: e.date,
      from: e.from,
      to: e.to,
      center: { lat: e.lat, lng: e.lng },
      radiusKm: e.radiusKm,
      title: e.title,
      short: e.short,
      detail: e.detail,
      sources: (e.sources ?? []).map((s) => ({ says: s.says, url: s.url })),
    })),
    routes: Object.fromEntries(Object.entries({ ...data.routes, ...ownRoutes }).map(([key, r]) => [key, route(r)])),
    routesCheckedOn: data.routesChecked ?? null,
    routesFrom: data.routesFrom ?? null,
    fares: cityFares({ transit: data.fares?.transit ?? null, taxi: data.fares?.taxi ?? null, cycle: data.fares?.cycle ?? null }),
    mapApp,
    directions: mapApp === "kakao" ? "kakao" : "google",
    lastTransit: data.lastTransit?.minutes ?? null,
    lines: data.lines ?? {},
    landmarks: data.landmarks ?? [],
  };
}
