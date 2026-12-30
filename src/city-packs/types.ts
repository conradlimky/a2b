/**
 * City packs (D123–D131). The first half is the data as it sits in
 * `src/city-packs/data/<city>/*.json` and `src/country-guides/data/<CC>.json`
 * (docs/city-packs/SPEC.md); the second half is `CityPack`, what the app reads, made from the
 * data by `buildCityPack` (build.ts).
 */
import type { LatLng } from "@/lib/geo";

// ---- the data files

/** Where a fact was read and the day someone saw it there. Null: not confirmed yet. */
export interface Source {
  url: string;
  checked: string | null;
}
type Window = [from: number, to: number];

export type TransitTable =
  | { kind: "flat"; fare: number }
  /** [km up to, fare]; the last band also covers anything longer */
  | { kind: "bands"; bands: [number, number][] }
  | { kind: "steps"; base: number; baseKm: number; steps: { toKm: number | null; everyKm: number; add: number }[] };

export interface TransitFares {
  operator: string;
  payment: string;
  table: TransitTable;
  note: string;
  source: Source | null;
}

export interface TaxiMeter {
  flag: number;
  flagM: number;
  stepM: number;
  step: number;
}
/** The meter in force from..to (minutes; to < from wraps past midnight): its own, or the first band's plus `pct` %. */
export type TaxiBand = { label: string; from: number; to: number } & (TaxiMeter | { pct: number });

export interface TaxiFares {
  operator: string;
  round: number;
  bands: TaxiBand[];
  note: string;
  source: Source | null;
}

export interface CycleFares {
  name: string;
  firstMinutes: number;
  firstFee: number;
  everyMinutes: number;
  fee: number;
  note: string;
  source: Source | null;
}

export interface FareTables {
  transit: TransitFares | null;
  transitNote?: string;
  taxi: TaxiFares | null;
  cycle: CycleFares | null;
}

export interface MonthNormal {
  hi: number;
  lo: number;
  wetDays?: number | null;
  snowDays?: number | null;
}

export interface Landmark {
  /** regex, case-insensitive, against a stop's name */
  match: string;
  part: string;
  room: number;
  name: string;
}

type RawStep = [string, ...(string | number)[]];
/** A looked-up door-to-door route, compact: [minutes, fare, km, changes, steps] */
export type RawRoute = [number, number, number, number, RawStep[]];

export interface PackData {
  id: string;
  name: string;
  countryCode: string;
  center: LatLng;
  radiusKm: number;
  timezone: string;
  currency: string;
  areas: string[];
  checked: string | null;
  holidays?: { dates: Record<string, string>; source: Source | null };
  rush: { key: string; short: string; name: string; am: Window | null; pm: Window | null; source: Source | null }[];
  normals: { key: string; short: string; name: string; source: Source | null; months: Record<string, MonthNormal> }[];
  blossomMonths?: { months: number[]; source: Source | null };
  events: {
    date: string;
    from: number;
    to: number;
    lat: number;
    lng: number;
    radiusKm: number;
    title: string;
    short: string;
    detail: string;
    sources: { url: string | null; checked: string | null; says: string }[];
  }[];
  fares: FareTables;
  lastTransit: { minutes: number; note: string; source: Source | null } | null;
  lines?: Record<string, { name: string; colour: string }>;
  landmarks?: Landmark[];
  /** door-to-door transit routes keyed by routeKey(a, b), where someone looked them up */
  routes?: Record<string, RawRoute>;
  routesChecked?: string | null;
  /** the app they were read from, e.g. "Kakao Map" */
  routesFrom?: string | null;
}

/** Where a city's chains have branches, by the name the shopping guide gives each (shops.json). Not every branch. */
export interface PackShops {
  source: Source | null;
  branches: Record<string, [lat: number, lng: number][]>;
}

export type PlaceKind = "sight" | "food" | "cafe" | "shop" | "outdoor" | "activity" | "night" | "event";

export interface PackPlace {
  id: string;
  name: string;
  local?: string;
  kind: PlaceKind;
  area: string;
  lat: number;
  lng: number;
  address: string;
  /** [weekdays, open, close] in minutes; close may pass 1440 */
  hours: [number[], number, number][] | null;
  hoursNote?: string;
  minutes: number;
  cost: { amount: number; note?: string } | null;
  indoor: boolean;
  website?: string | null;
  sources: (Source & { for: string[] })[];
}

export interface PackItinerary {
  days: number;
  title: string;
  summary: string;
  checked: string;
  /** weekdays (0 = Sunday) the plan can't start on */
  avoidStart: number[];
  plan: { title: string; stops: { place: string; start: string; minutes: number; mode: "walk" | "transit" | "drive" | "cycle"; note?: string }[] }[];
}

interface Sourced<T> {
  value: T;
  source: Source | null;
}
export type AppFor = "maps" | "transit" | "taxi" | "food" | "pay" | "chat" | "translate" | "stay" | "tickets" | "shop" | "weather" | "safety" | "sim" | "other";

export interface CountryGuide {
  code: string;
  name: string;
  checked: string;
  mapApp: "google" | "kakao" | "naver" | "amap";
  holidays: { dates: Record<string, string>; source: Source | null };
  apps: {
    name: string;
    local?: string;
    for: AppFor;
    does: string;
    url: string;
    english: boolean | null;
    foreignCard: boolean | null;
    foreignNumber: boolean | null;
    source: Source | null;
  }[];
  essentials: {
    emergency: { label: string; number: string; source: Source | null }[];
    plugs: { types: string[]; volts: number; hz: number | string; source: Source | null } | null;
  } & Record<"entry" | "payment" | "tipping" | "water" | "sim" | "driving" | "transitCard" | "taxFree", Sourced<string> | null>;
}

/** The little that is known about every pack without loading it (generated.ts). */
export interface PackMeta {
  id: string;
  name: string;
  countryCode: string;
  center: LatLng;
  radiusKm: number;
  timezone: string;
  currency: string;
  areas: string[];
  itineraries: (Pick<PackItinerary, "days" | "title" | "summary" | "checked" | "avoidStart"> & { stops: number })[];
  landmarks: boolean;
}

// ---- what the app reads

/** A source behind a rush-hour window, kept so the UI can show where each number came from. */
export interface RushSource {
  key: string;
  short: string;
  name: string;
  url: string | null;
  /** minutes after midnight, [start, end) */
  am: [number, number] | null;
  pm: [number, number] | null;
}

export interface ClimateNormal {
  /** the source's short name ("KMA") and what to cite ("KMA 1991–2020 normals") */
  source: string;
  label: string;
  hi: number;
  lo: number;
  /** average days in the month with rain or snow, and with snow */
  wetDays: number | null;
  snowDays: number | null;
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
  sources: { says: string; url: string | null }[];
}

/** One step of a public-transport route as someone read it from a map app. */
export type RouteStep =
  | { kind: "walk"; minutes: number; metres: number }
  | { kind: "subway" | "bus"; line: string; from: string; to: string; minutes: number; stops: number }
  /** a coach unless `mode` says it is a train */
  | { kind: "intercity"; label: string; from: string; to: string; minutes: number; mode?: "bus" | "train" }
  | { kind: "hike"; minutes: number; text: string };

export interface KnownRoute {
  minutes: number;
  fare: number;
  km: number;
  steps: RouteStep[];
}

/** The fare tables as written, and what each comes to; a mode nobody confirmed is null (D125). */
export interface CityFares {
  tables: FareTables;
  transit: ((km: number) => number) | null;
  taxi: ((km: number, departMinutes: number | null) => number) | null;
  cycle: ((minutes: number) => number) | null;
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
  areas: string[];
  /** the country's public holidays and the city's own */
  holidays: Record<string, string>;
  rush: RushSource[];
  /** by month (1–12), the national weather service first */
  normals: Record<number, ClimateNormal[]>;
  blossomMonths: number[];
  events: CrowdEvent[];
  /** door-to-door transit routes keyed by routeKey(a, b) */
  routes: Record<string, KnownRoute>;
  routesCheckedOn: string | null;
  routesFrom: string | null;
  fares: CityFares;
  /** what directions links open in, from the country's guide */
  mapApp: CountryGuide["mapApp"];
  /** which deep-link directions provider that is today */
  directions: "kakao" | "google";
  /** minutes after midnight when the last trains start leaving (a rough city-wide hook; lines differ) */
  lastTransit: number | null;
  lines: Record<string, { name: string; colour: string }>;
  landmarks: Landmark[];
}
