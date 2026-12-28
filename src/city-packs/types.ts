import type { LatLng } from "@/lib/geo";

/** A source behind a rush-hour window, kept so the UI can show where each number came from. */
export interface RushSource {
  key: string;
  short: string;
  name: string;
  url: string;
  /** minutes after midnight, [start, end) */
  am: [number, number] | null;
  pm: [number, number] | null;
}

export interface ClimateNormal {
  source: string;
  hi: number;
  lo: number;
}

export interface CrowdEvent {
  date: string;
  /** minutes after midnight of `date`; `to` may pass 1440 */
  from: number;
  to: number;
  center: LatLng;
  radiusKm: number;
  title: string;
  short: string;
  detail: string;
  sources: string[];
}

/** One step of a public-transport route as read from Kakao Map. */
export type RouteStep =
  | { kind: "walk"; minutes: number; metres: number }
  | { kind: "subway" | "bus"; line: string; from: string; to: string; minutes: number; stops: number }
  | { kind: "intercity"; label: string; from: string; to: string; minutes: number }
  | { kind: "hike"; minutes: number; text: string };

export interface KnownRoute {
  minutes: number;
  fare: number;
  km: number;
  steps: RouteStep[];
}

export interface CityPack {
  id: string;
  name: string;
  country: string;
  center: LatLng;
  radiusKm: number;
  timezone: string;
  /** what `fares` and the stored routes' fares are in, whatever currency a trip is kept in */
  currency: string;
  holidays: Record<string, string>;
  rush: RushSource[];
  normals: Record<number, ClimateNormal[]>;
  /** average snowy days per month */
  snowDays: Record<number, number>;
  events: CrowdEvent[];
  /** door-to-door transit routes keyed by routeKey(a, b) */
  routes: Record<string, KnownRoute>;
  routesCheckedOn: string | null;
  fares: {
    transit(km: number): number;
    taxi(km: number, departMinutes: number | null): number;
    cycle(minutes: number): number;
  } | null;
  /** which deep-link directions provider suits the country */
  directions: "kakao" | "google";
  /** minutes after midnight when the last trains start leaving (a rough city-wide hook; lines differ) */
  lastTransit: number | null;
}
