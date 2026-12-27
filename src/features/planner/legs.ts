"use client";
import { useQueries, useQuery } from "@tanstack/react-query";
import type { Item } from "@/domain/types";
import { haversineKm, type LatLng } from "@/lib/geo";
import { parseHM } from "@/lib/time";
import { providers } from "@/providers/registry";
import { WALK_KM, type RoutableMode, type RouteResult } from "@/providers/routing/types";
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
/** The street server rests a minute after a failure: ask again after that for what it still owes. */
const again = (routes: (RouteResult | null | undefined)[]) => (routes.some((r) => r?.retry) ? 65_000 : false);

const located = (i: Item): i is Item & { lat: number; lng: number } =>
  i.type === "place" && i.lat != null && i.lng != null;

function legsQuery(planId: string, items: Item[]) {
  const stops = items.filter(located);
  const wanted = stops.slice(0, -1).flatMap((a, k) => {
    const mode = ROUTABLE.find((m) => m === a.travelModeToNext);
    if (!mode) return [];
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
    queryKey: ["legs", planId, stops.map((s) => `${s.id}:${s.travelModeToNext}:${departOf(s)}:${s.lat},${s.lng}`).join(";")],
    queryFn: async () => legs(await Promise.all(requests.map((r) => providers().routing.route(r)))),
    // street routes take a moment to arrive: show the best figures so far meanwhile
    placeholderData: () => legs(requests.map((r) => providers().routing.now(r))),
    staleTime: Infinity,
    refetchInterval: (q: { state: { data?: Map<string, Leg> } }) => again([...(q.state.data?.values() ?? [])].map((l) => l.route)),
  };
}

/** Travel legs between consecutive located stops of one plan, keyed by the leg's first stop. */
export function useLegs(planId: string, items: Item[]) {
  return useQuery(legsQuery(planId, items));
}

/** Nearer than this (km), it's the same spot: nothing to travel. */
const HERE_KM = 0.15;

/** A single leg that isn't between two stops: from the hotel in the morning, or back to it. By public transport, or on foot when it's close; null when already there. */
export function useRoute(from: LatLng | null, to: LatLng | null, depart: number | null = null) {
  const request = from && to && haversineKm(from, to) > HERE_KM ? { from, to, mode: haversineKm(from, to) < WALK_KM ? ("walk" as const) : ("transit" as const), departMinutes: depart } : null;
  const { data } = useQuery({
    queryKey: ["route", request && `${request.mode}:${depart}:${request.from.lat},${request.from.lng}>${request.to.lat},${request.to.lng}`],
    queryFn: () => providers().routing.route(request!),
    placeholderData: () => (request ? providers().routing.now(request) : undefined),
    enabled: !!request,
    staleTime: Infinity,
    refetchInterval: (q) => again([q.state.data]),
  });
  return request && data ? { mode: request.mode, route: data } : null;
}

export type StreetPaths = Record<string, [number, number][]>;
const streets = (results: { data?: Map<string, Leg> }[]): StreetPaths =>
  Object.fromEntries(results.flatMap((r) => [...(r.data?.values() ?? [])].filter((l) => l.route.quality === "routed").map((l) => [l.fromId, l.route.path])));

/** Streets to draw between stops, by the leg's first stop. Only reads what the day cards looked up. */
export function useStreetPaths(view: TripView): StreetPaths {
  return useQueries({
    queries: view.days.flatMap((d) => d.plans.map((p) => ({ ...legsQuery(p.plan.id, p.items), placeholderData: undefined, enabled: false }))),
    combine: streets,
  });
}
