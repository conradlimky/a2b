"use client";
import { useQuery } from "@tanstack/react-query";
import type { Item } from "@/domain/types";
import { parseHM } from "@/lib/time";
import { providers } from "@/providers/registry";
import type { RoutableMode, RouteResult } from "@/providers/routing/types";

export interface Leg {
  fromId: string;
  toId: string;
  mode: RoutableMode;
  route: RouteResult;
  /** when the leg leaves, minutes after local midnight (end of the first stop), if timed */
  depart: number | null;
}

/** A stop's end time: start + duration (30 min when unknown), or null when it has no time. */
export function departOf(i: Pick<Item, "startTime" | "durationMinutes">): number | null {
  const s = parseHM(i.startTime ?? "");
  return s == null ? null : s + (i.durationMinutes ?? 30);
}

const ROUTABLE: RoutableMode[] = ["walk", "drive", "transit", "cycle"];
const located = (i: Item): i is Item & { lat: number; lng: number } =>
  i.type === "place" && i.lat != null && i.lng != null;

/** Travel legs between consecutive located stops of one plan, keyed by the leg's first stop. */
export function useLegs(planId: string, items: Item[], fallback: RoutableMode) {
  const stops = items.filter(located);
  const key = stops.map((s) => `${s.id}:${s.travelModeToNext}:${departOf(s)}`).join(",");
  return useQuery({
    queryKey: ["legs", planId, key],
    queryFn: async () => {
      const out = new Map<string, Leg>();
      for (let k = 0; k < stops.length - 1; k++) {
        const a = stops[k];
        const b = stops[k + 1];
        if (a.travelModeToNext === "none" || a.travelModeToNext === "flight")
          continue;
        const mode = ROUTABLE.includes(a.travelModeToNext as RoutableMode)
          ? (a.travelModeToNext as RoutableMode)
          : fallback;
        const depart = departOf(a);
        const route = await providers().routing.route({ from: a, to: b, mode, departMinutes: depart });
        if (route) out.set(a.id, { fromId: a.id, toId: b.id, mode, route, depart });
      }
      return out;
    },
    staleTime: Infinity,
  });
}
