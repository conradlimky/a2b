/**
 * Packing ideas (M14, D88): suggestions from the trip's weather (forecast or typical), its stops
 * and its bookings, each with the reason. Pure. Ideas already covered by a checklist item (by
 * keyword, any list) are left out, so adding them once makes them go away.
 */
import type { TripBundle } from "@/domain/types";

export interface WeatherDay {
  lo: number;
  hi: number;
  /** 0–1 */
  precipChance: number | null;
  snowCm: number | null;
}

export type PackingId =
  | "thermals"
  | "hatGloves"
  | "handWarmers"
  | "waterproofBoots"
  | "umbrella"
  | "sunscreen"
  | "traction"
  | "passport"
  | "laundry";

export interface PackingIdea {
  id: PackingId;
  /** values for the reason message */
  why: Record<string, string | number>;
}

/** Words that mean a checklist already covers the idea (lower case). */
export const COVERED_BY: Record<PackingId, string[]> = {
  thermals: ["thermal", "base layer", "heattech", "long johns"],
  hatGloves: ["glove", "mitten", "beanie", "hat"],
  handWarmers: ["hand warmer", "heat pack", "hot pack"],
  waterproofBoots: ["waterproof boot", "snow boot", "winter boot"],
  umbrella: ["umbrella", "rain jacket", "raincoat", "poncho"],
  sunscreen: ["sunscreen", "sunblock", "spf"],
  traction: ["crampon", "spikes", "cleat", "microspike"],
  passport: ["passport"],
  laundry: ["laundry"],
};

/** a checklist text covers an idea when one of its words starts a word there ("Gloves" ✓, "that" ✗ for "hat") */
export const covers = (text: string, id: PackingId) =>
  COVERED_BY[id].some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i").test(text));

const TICKETED = new Set(["flight", "ferry"]);
const wet = (w: WeatherDay) => (w.precipChance ?? 0) >= 0.4;
const snowy = (w: WeatherDay) => (w.snowCm ?? 0) > 0 || (wet(w) && w.lo <= 1);

export function packingIdeas(bundle: TripBundle, weather: WeatherDay[]): PackingIdea[] {
  const out: PackingIdea[] = [];
  const add = (id: PackingId, why: Record<string, string | number> = {}) => out.push({ id, why });
  if (weather.length) {
    const lo = Math.min(...weather.map((w) => w.lo));
    const hi = Math.max(...weather.map((w) => w.hi));
    if (lo <= 0) add("thermals", { lo: Math.round(lo) });
    if (lo <= 3) add("hatGloves", { lo: Math.round(lo) });
    if (lo <= -8) add("handWarmers", { lo: Math.round(lo) });
    const snowDays = weather.filter(snowy).length;
    if (snowDays) add("waterproofBoots", { count: snowDays });
    const rainDays = weather.filter((w) => wet(w) && !snowy(w)).length;
    if (rainDays) add("umbrella", { count: rainDays });
    if (hi >= 25) add("sunscreen", { hi: Math.round(hi) });
    const trails = [...new Set(bundle.items.filter((i) => i.kind === "outdoor").map((i) => i.name))];
    if (lo <= 0 && trails.length) add("traction", { count: trails.length, first: trails[0] });
  }
  const abroad = bundle.reservations.filter((r) => TICKETED.has(r.type)).length;
  if (abroad) add("passport", { count: abroad });
  const nights = Math.max(0, bundle.trip.numDays - 1);
  if (nights >= 7) add("laundry", { count: nights });

  const have = bundle.checklists.flatMap((c) => c.items.map((i) => i.text));
  return out.filter((x) => !have.some((h) => covers(h, x.id)));
}
