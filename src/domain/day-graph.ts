/**
 * The one-per-day graph (D66): a pure model of the day (temperature, precipitation, sky, rush,
 * crowd events, stops, legs) and the text for its hover readout and the Conditions finding.
 * Drawing lives in src/features/graph/.
 */
import type { CityPack, CrowdEvent } from "@/city-packs/types";
import type { LatLng } from "@/lib/geo";
import { clock } from "@/lib/display";
import { fmtDeg } from "@/lib/format";
import { altitudeAt, goldenEvening, type SunDay } from "@/lib/sun";
import { commuterDay, eventsOn, type DayKind, rushCount, rushQuorum, rushWindows } from "./traffic";

/** The x axis: 05:00 to 24:00 in the trip's time zone. */
export const GRAPH_FROM = 300;
export const GRAPH_TO = 1440;
export type GraphMode = "weather" | "temp" | "traffic";
export const GRAPH_MODES: GraphMode[] = ["weather", "temp", "traffic"];

export interface HourWeather {
  /** °C */
  t: number;
  /** apparent temperature °C */
  feels: number | null;
  /** precipitation in the hour from here, mm */
  p: number;
  /** snowfall in the hour from here, cm */
  snow: number | null;
  /** cloud cover 0–100 */
  cloud: number | null;
}

export interface GraphStop {
  id: string;
  label: string;
  name: string;
  start: number;
  end: number;
}

export interface GraphLeg {
  depart: number;
  minutes: number;
  mode: string;
  fromName: string;
}

export interface GraphInput {
  date: string | null;
  sun: SunDay | null;
  /** the city pack when the day is in its area, else null (no rush data) */
  city: CityPack | null;
  normal: { hi: number; lo: number } | null;
  snowChance: number | null;
  /** `snowChance` counts any rain or snow, not only snow: from past records, or "typical" from long-run averages */
  anyFall?: boolean | "typical";
  /** 24 hourly values from a live forecast, or null */
  hours: HourWeather[] | null;
  /** typical wind for the wind chill when there is no live data, km/h */
  windKmh?: number;
  stops: GraphStop[];
  legs: GraphLeg[];
  /** where the day's stops are: only crowd events around them show (none: all of the city's) */
  near?: LatLng[];
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Wind chill (JAG/TI, °C, km/h); the air temperature above 10° or in near calm. */
export function windChill(t: number, kmh: number) {
  if (t > 10 || kmh < 4.8) return t;
  const v = kmh ** 0.16;
  return 13.12 + 0.6215 * t - 11.37 * v + 0.3965 * t * v;
}

/** Typical diurnal curve from the normals: the low just after sunrise, the high at 14:30. */
export function diurnal(normal: { hi: number; lo: number }, sun: SunDay | null, minute: number) {
  const tmin = (sun?.rise ?? 420) + 20;
  const tmax = 870;
  let m = ((minute % 1440) + 1440) % 1440;
  if (m < tmin) m += 1440;
  const { hi, lo } = normal;
  if (m <= tmax) return lo + ((hi - lo) * (1 - Math.cos((Math.PI * (m - tmin)) / (tmax - tmin)))) / 2;
  return lo + ((hi - lo) * (1 + Math.cos((Math.PI * (m - tmax)) / (tmin + 1440 - tmax)))) / 2;
}

export type PrecipLevel = "none" | "flurries" | "light" | "moderate" | "heavy";
export const precipLevel = (mm: number): PrecipLevel =>
  mm <= 0.01 ? "none" : mm < 0.25 ? "flurries" : mm < 1 ? "light" : mm < 3 ? "moderate" : "heavy";

/** Flakes (or streaks) per 4 px column, 0–1.4: none when dry, more as mm/h rises. */
export const flakeDensity = (mm: number) => (mm <= 0.01 ? 0 : clamp(0.2 + mm * 0.45, 0, 1.4));

export type Quiet = Extract<DayKind, { commute: false }>;

export interface DayModel extends GraphInput {
  live: boolean;
  temp(m: number): number | null;
  feels(m: number): number | null;
  /** mm/h */
  precip(m: number): number;
  snowing(m: number): boolean;
  cloud(m: number): number | null;
  rush: [number, number][];
  /** why there is no commuter rush (weekend or holiday); null when there is one */
  quiet: Quiet | null;
  events: CrowdEvent[];
}

/** what falls from the sky on a day with this low */
export const fallKind = (lo: number): "rain" | "wet" => (lo > 3 ? "rain" : "wet");

export function dayModel(input: GraphInput): DayModel {
  const { hours, normal, sun, snowChance, city, date } = input;
  const hv = (k: keyof HourWeather, m: number): number | null => {
    if (!hours?.length) return null;
    const h = clamp(m / 60, 0, 23);
    const a = Math.floor(h);
    const b = Math.min(23, a + 1);
    const x = hours[a]?.[k];
    const y = hours[b]?.[k];
    if (x == null) return null;
    return y == null ? x : x + (y - x) * (h - a);
  };
  const temp = (m: number) => hv("t", m) ?? (normal ? diurnal(normal, sun, m) : null);
  const kind = commuterDay(city, date);
  return {
    ...input,
    live: !!hours?.length,
    temp,
    feels: (m) => {
      const live = hv("feels", m);
      if (live != null) return live;
      const t = temp(m);
      return t == null ? null : windChill(t, input.windKmh ?? 9);
    },
    // typical: a light, steady expectation scaled by the snowy-day share
    precip: (m) => hv("p", m) ?? (snowChance != null ? snowChance * 0.35 : 0),
    snowing: (m) => {
      const s = hv("snow", m);
      const t = temp(m);
      if (s != null) return s > 0 || (t != null && t <= 1);
      return t == null || t <= 1;
    },
    cloud: (m) => hv("cloud", m),
    rush: city && kind.commute ? rushWindows(city) : [],
    quiet: city && !kind.commute ? (kind as Quiet) : null,
    events: eventsOn(city, date, input.near).filter((e) => e.to > GRAPH_FROM && e.from < GRAPH_TO),
  };
}

/** Minutes where the temperature is lowest and highest on the axis. */
export function tempExtremes(M: DayModel): { min: number; max: number } | null {
  if (M.temp(720) == null) return null;
  let min = GRAPH_FROM;
  let max = GRAPH_FROM;
  for (let m = GRAPH_FROM; m <= GRAPH_TO; m += 5) {
    if (M.temp(m)! < M.temp(min)!) min = m;
    if (M.temp(m)! > M.temp(max)!) max = m;
  }
  return { min, max };
}

/** One readout part: a message key under "graph.read" and its values. */
export type Part = [key: string, values?: Record<string, string | number>];

const skyPart = (sun: SunDay, m: number): Part => {
  const a = altitudeAt(sun, m);
  if (a < -6) return ["night"];
  if (a < -4) return ["blueHour"];
  if (a < 0) return ["glow"];
  if (a < 6) return ["golden"];
  return ["sunUp", { deg: Math.round(a) }];
};

const cloudKey = (c: number | null) => (c == null ? null : c < 20 ? "clear" : c < 60 ? "partly" : c < 90 ? "mostly" : "overcast");

const wetValues = (M: DayModel) => ({ pct: Math.round((M.snowChance ?? 0) * 100), kind: fallKind(M.normal?.lo ?? 0) });

/** What the graph says at minute `m` in `mode`: parts joined with " · " after the time. */
export function readout(M: DayModel, mode: GraphMode, m: number): Part[] {
  const out: Part[] = [];
  if (mode === "weather") {
    const mm = M.precip(m);
    const level = precipLevel(mm);
    if (M.live) {
      const sky = cloudKey(M.cloud(m));
      const fall: Part | null = level === "none" ? null : [M.snowing(m) ? "snowMm" : "rainMm", { level, mm: mm.toFixed(1) }];
      if (sky && fall) out.push(["skyAnd", { sky, level, kind: M.snowing(m) ? "snow" : "rain", mm: mm.toFixed(1) }]);
      else if (fall) out.push(fall);
      else out.push(sky ? ["skyOnly", { sky }] : ["dry"]);
    } else if (M.snowChance != null && M.anyFall) {
      out.push(["typicalWet", wetValues(M)]);
    } else if (M.snowChance != null) {
      out.push(M.snowing(m) ? ["typicalSnow", { pct: Math.round(M.snowChance * 100) }] : ["typicalRain"]);
    }
    if (M.sun) {
      out.push(skyPart(M.sun, m));
      if (Math.abs(m - M.sun.rise) <= 12) out.push(["sunrise", { at: clock(M.sun.rise) }]);
      if (Math.abs(m - M.sun.set) <= 12) out.push(["sunset", { at: clock(M.sun.set) }]);
    }
  } else if (mode === "temp") {
    const t = M.temp(m);
    const f = M.feels(m);
    if (t == null) out.push(["noTemp"]);
    else if (f != null && Math.round(f) !== Math.round(t)) out.push(["tempFeels", { t: fmtDeg(t), f: fmtDeg(f) }]);
    else out.push(["temp", { t: fmtDeg(t) }]);
  } else {
    const ev = M.events.find((e) => e.from <= m && m < e.to);
    if (ev) out.push(["event", { title: ev.title, detail: ev.detail }]);
    if (!M.city) out.push(["away"]);
    else if (M.quiet) out.push([M.quiet.why === "holiday" ? "holidayQuiet" : "weekendQuiet", { name: M.quiet.why === "holiday" ? (M.quiet.holiday ?? "") : "" }]);
    else if (M.city.rush.length) {
      // a pack with no rush sources says nothing here: "0 of 0 sources" is not a rush, nor proof of quiet trains
      const c = rushCount(M.city, m);
      const n = M.city.rush.length;
      out.push(c >= rushQuorum(M.city) ? ["rush", { c, n }] : c ? ["busy", { c, n }] : ["quietTrains"]);
    }
  }
  const stop = M.stops.find((s) => s.start <= m && m < s.end);
  if (stop) out.push(["at", { label: stop.label, name: stop.name }]);
  const leg = M.legs.find((l) => l.depart <= m && m < l.depart + Math.max(10, l.minutes));
  if (leg && !stop) out.push(["leaving", { name: leg.fromName, mode: leg.mode }]);
  return out;
}

/** The Conditions tab's one-line finding for a day in `mode`. */
export function finding(M: DayModel, mode: GraphMode): Part[] {
  const out: Part[] = [];
  if (mode === "weather") {
    if (M.sun) out.push(["fSun", { rise: clock(M.sun.rise), set: clock(M.sun.set), golden: clock(goldenEvening(M.sun)[0] ?? M.sun.set) }]);
    if (M.live) out.push(["fLive"]);
    else if (M.anyFall && M.snowChance != null) out.push([M.anyFall === "typical" ? "fWetTypical" : "fWet", wetValues(M)]);
    else if (M.snowChance) out.push(["fSnow", { n: Math.max(1, Math.round(1 / M.snowChance)) }]);
  } else if (mode === "temp") {
    const x = tempExtremes(M);
    if (x) out.push(["fTemp", { lo: fmtDeg(M.temp(x.min)!), loAt: clock(x.min), hi: fmtDeg(M.temp(x.max)!), hiAt: clock(x.max) }]);
    else out.push(["noTemp"]);
  } else {
    if (!M.city) out.push(["away"]);
    else if (M.quiet) out.push(["fNoRush"]);
    else if (M.city.rush.length) out.push(["fRush", { windows: M.rush.map(([a, b]) => `${clock(a)}–${clock(b)}`).join("|") }]);
    for (const e of M.events) out.push(["fEvent", { title: e.title, from: clock(e.from), to: clock(e.to) }]);
  }
  return out;
}

/** Deterministic pseudo-random numbers, so a redraw (or a still frame) is the same picture. */
export function seeded(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
