"use client";
import { useQueries, useQuery } from "@tanstack/react-query";
import type { CityPack } from "@/city-packs/types";
import type { Item } from "@/domain/types";
import { haversineKm, type LatLng } from "@/lib/geo";
import { parseHM } from "@/lib/time";
import { providers } from "@/providers/registry";
import type { RoutableMode, RouteResult } from "@/providers/routing/types";
import type { TripView } from "./derive";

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

/** how people get between stops that have no mode of their own */
export const usualMode = (city: CityPack | null): "walk" | "transit" => (city?.defaultMode === "transit" ? "transit" : "walk");

function legsQuery(planId: string, items: Item[], fallback: RoutableMode) {
  const stops = items.filter(located);
  const wanted = stops.slice(0, -1).flatMap((a, k) => {
    if (a.travelModeToNext === "none" || a.travelModeToNext === "flight") return [];
    const mode = ROUTABLE.includes(a.travelModeToNext as RoutableMode) ? (a.travelModeToNext as RoutableMode) : fallback;
    return [{ a, b: stops[k + 1], mode, depart: departOf(a) }];
  });
  const legs = (routes: (RouteResult | null)[]) =>
    new Map<string, Leg>(
      wanted.flatMap(({ a, b, mode, depart }, k) => {
        const route = routes[k];
        return route ? [[a.id, { fromId: a.id, toId: b.id, mode, route, depart }]] : [];
      }),
    );
  const requests = wanted.map(({ a, b, mode, depart }) => ({ from: a, to: b, mode, departMinutes: depart }));
  return {
    queryKey: ["legs", planId, fallback, stops.map((s) => `${s.id}:${s.travelModeToNext}:${departOf(s)}:${s.lat},${s.lng}`).join(";")],
    queryFn: async () => legs(await Promise.all(requests.map((r) => providers().routing.route(r)))),
    // street routes take a moment to arrive: show the best figures so far meanwhile
    placeholderData: () => legs(requests.map((r) => providers().routing.now(r))),
    staleTime: Infinity,
  };
}

/** Travel legs between consecutive located stops of one plan, keyed by the leg's first stop. */
export function useLegs(planId: string, items: Item[], fallback: RoutableMode) {
  return useQuery(legsQuery(planId, items, fallback));
}

/** Closer than this, people walk even where they usually take the train. */
const WALK_KM = 1.2;

/** A single leg that isn't between two stops: from the hotel in the morning, or back to it. */
export function useRoute(from: LatLng | null, to: LatLng | null, usual: RoutableMode, depart: number | null = null) {
  const request = from && to && { from, to, mode: haversineKm(from, to) < WALK_KM ? ("walk" as const) : usual, departMinutes: depart };
  const { data } = useQuery({
    queryKey: ["route", request && `${request.mode}:${depart}:${request.from.lat},${request.from.lng}>${request.to.lat},${request.to.lng}`],
    queryFn: () => providers().routing.route(request!),
    placeholderData: () => (request ? providers().routing.now(request) : undefined),
    enabled: !!request,
    staleTime: Infinity,
  });
  return request && data ? { mode: request.mode, route: data } : null;
}

export type StreetPaths = Record<string, [number, number][]>;
const streets = (results: { data?: Map<string, Leg> }[]): StreetPaths =>
  Object.fromEntries(results.flatMap((r) => [...(r.data?.values() ?? [])].filter((l) => l.route.quality === "routed").map((l) => [l.fromId, l.route.path])));

/** Streets to draw between stops, by the leg's first stop. Only reads what the day cards looked up. */
export function useStreetPaths(view: TripView): StreetPaths {
  const mode = usualMode(view.city);
  return useQueries({
    queries: view.days.flatMap((d) => d.plans.map((p) => ({ ...legsQuery(p.plan.id, p.items, mode), placeholderData: undefined, enabled: false }))),
    combine: streets,
  });
}
