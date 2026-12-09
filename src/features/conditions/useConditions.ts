"use client";
import { useQueries } from "@tanstack/react-query";
import type { CrowdEvent } from "@/city-packs/types";
import { dayLocation, placeKey, summarise, tempScale } from "@/domain/conditions";
import type { DayView, TripView } from "@/features/planner/derive";
import type { LatLng } from "@/lib/geo";
import { sunTimes, type SunDay } from "@/lib/sun";
import { providers } from "@/providers/registry";
import type { DailyWeather } from "@/providers/weather";

export interface DayConditions {
  day: DayView;
  at: LatLng | null;
  sun: SunDay | null;
  weather: DailyWeather | null;
  events: CrowdEvent[];
}

/** Weather (one request per place), sun times at each day's own location, and the city's events. */
export function useConditions(view: TripView) {
  const fallback = view.bundle.trip.center ?? view.city?.center ?? null;
  const located = view.days.map((d) => ({
    d,
    at: dayLocation(d.plans[0]?.items ?? [], d.stays.sleeping.map((s) => s.reservation), fallback),
  }));
  const groups = new Map<string, { at: LatLng; dates: string[] }>();
  for (const { d, at } of located) {
    if (!at || !d.date) continue;
    const g = groups.get(placeKey(at)) ?? { at, dates: [] };
    g.dates.push(d.date);
    groups.set(placeKey(at), g);
  }
  const weather = providers().weather;
  const results = useQueries({
    queries: [...groups].map(([key, g]) => ({
      queryKey: ["weather", weather.id, key, g.dates.join(",")],
      queryFn: () => weather.daily(g.at, g.dates),
      staleTime: 3 * 3600_000,
    })),
  });
  const byKey = new Map([...groups.keys()].map((k, n) => [k, results[n]?.data ?? []]));
  const days: DayConditions[] = located.map(({ d, at }) => ({
    day: d,
    at,
    sun: at && d.date ? sunTimes(d.date, at.lat, at.lng, d.tz) : null,
    weather: (at && d.date && byKey.get(placeKey(at))?.find((w) => w.date === d.date)) || null,
    events: d.date ? (view.city?.events ?? []).filter((e) => e.date === d.date) : [],
  }));
  return {
    days,
    loading: results.some((r) => r.isPending),
    summary: summarise(days.map((c) => ({ n: c.day.n, weather: c.weather, sunset: c.sun?.set ?? null }))),
    scale: tempScale(days.map((c) => c.weather)),
    sources: [...new Set(days.flatMap((c) => (c.weather ? [c.weather.source] : [])))],
    hasForecast: days.some((c) => c.weather?.basis === "forecast"),
  };
}
