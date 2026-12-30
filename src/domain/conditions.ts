/** Conditions per day: where the day happens, what to wear, and the trip's extremes. Pure. */
import type { ClimateNormal } from "@/city-packs/types";
import type { LatLng } from "@/lib/geo";
import type { Item, Reservation } from "@/domain/types";

/** Where a day happens: the middle of its stops, else that night's lodging, else the trip's centre. */
export function dayLocation(items: Item[], sleeping: Reservation[], fallback: LatLng | null): LatLng | null {
  const pts = items.filter((i) => i.type === "place" && i.lat != null && i.lng != null);
  if (pts.length) {
    return {
      lat: pts.reduce((s, i) => s + i.lat!, 0) / pts.length,
      lng: pts.reduce((s, i) => s + i.lng!, 0) / pts.length,
    };
  }
  const stay = sleeping.find((r) => r.lat != null && r.lng != null);
  return stay ? { lat: stay.lat!, lng: stay.lng! } : fallback;
}

/**
 * The share of a month's days with snow, or with any rain or snow where snow is rare or not
 * counted (under one snowy day a month).
 */
export function normalChance(n: Pick<ClimateNormal, "wetDays" | "snowDays">, days: number): { chance: number; anyFall: boolean } | null {
  const snowy = n.snowDays != null && (n.snowDays >= 1 || n.wetDays == null);
  const count = snowy ? n.snowDays : n.wetDays;
  return count == null ? null : { chance: count / days, anyFall: !snowy };
}

/** Days within ~25 km share one weather request (0.25° grid). */
export const placeKey = (p: LatLng) => `${(Math.round(p.lat * 4) / 4).toFixed(2)},${(Math.round(p.lng * 4) / 4).toFixed(2)}`;

export type Wear = "thermal" | "coat" | "jacket" | "light";

/** A clothing hint from the day's low and high (°C). */
export function wearFor(lo: number, hi: number): Wear {
  if (lo <= -5 || hi <= 0) return "thermal";
  if (lo <= 5) return "coat";
  if (hi <= 20) return "jacket";
  return "light";
}

export interface DayWeather {
  hi: number;
  lo: number;
  precipChance: number | null;
  snowCm: number | null;
}

export interface ConditionsSummary {
  coldest: { lo: number; n: number } | null;
  warmest: { hi: number; n: number } | null;
  /** days at least as likely as not to have rain or snow; null when no chances are known */
  wetLikely: number[] | null;
  earliestSunset: { set: number; n: number } | null;
}

export function summarise(days: { n: number; weather: DayWeather | null; sunset: number | null }[]): ConditionsSummary {
  let coldest: ConditionsSummary["coldest"] = null;
  let warmest: ConditionsSummary["warmest"] = null;
  let earliestSunset: ConditionsSummary["earliestSunset"] = null;
  const wet: number[] = [];
  let wetKnown = false;
  for (const d of days) {
    const w = d.weather;
    if (w) {
      if (!coldest || w.lo < coldest.lo) coldest = { lo: w.lo, n: d.n };
      if (!warmest || w.hi > warmest.hi) warmest = { hi: w.hi, n: d.n };
      if (w.precipChance != null) {
        if (w.precipChance >= 0.5) wet.push(d.n);
        wetKnown = true;
      }
    }
    if (d.sunset != null && (!earliestSunset || d.sunset < earliestSunset.set)) earliestSunset = { set: d.sunset, n: d.n };
  }
  return {
    coldest,
    warmest,
    wetLikely: wetKnown ? wet : null,
    earliestSunset,
  };
}

/** The scale for the temperature bars: the trip's range, widened to include 0 °C when close. */
export function tempScale(ws: (DayWeather | null)[]): { min: number; max: number } | null {
  const known = ws.filter((w): w is DayWeather => !!w);
  if (!known.length) return null;
  let min = Math.floor(Math.min(...known.map((w) => w.lo)));
  let max = Math.ceil(Math.max(...known.map((w) => w.hi)));
  if (min > 0 && min < 5) min = 0;
  if (max < 0 && max > -5) max = 0;
  if (max - min < 6) max = min + 6;
  return { min, max };
}
