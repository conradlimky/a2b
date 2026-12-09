import type { CityPack } from "@/city-packs/types";

/** Consensus weekday rush windows (minutes after midnight): the span most sources agree on. */
export function rushWindows(city: CityPack | null): [number, number][] {
  if (!city?.rush.length) return [];
  const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const out: [number, number][] = [];
  for (const k of ["am", "pm"] as const) {
    const ws = city.rush.map((r) => r[k]).filter((w): w is [number, number] => !!w);
    if (ws.length) out.push([med(ws.map((w) => w[0])), med(ws.map((w) => w[1]))]);
  }
  return out;
}
