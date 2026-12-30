"use client";
import type { CrowdEvent } from "@/city-packs/types";
import { summarise, tempScale } from "@/domain/conditions";
import { eventsOn, spots } from "@/domain/traffic";
import type { DayView, TripView } from "@/features/planner/derive";
import type { LatLng } from "@/lib/geo";
import type { SunDay } from "@/lib/sun";
import type { DailyWeather } from "@/providers/weather";
import { useTripWeather } from "./trip-weather";

export interface DayConditions {
  day: DayView;
  at: LatLng | null;
  sun: SunDay | null;
  weather: DailyWeather | null;
  events: CrowdEvent[];
}

/** Weather (one request per place), sun times at each day's own location, and the city's events. */
export function useConditions(view: TripView) {
  const { byDay, loading } = useTripWeather();
  const days: DayConditions[] = view.days.map((d) => {
    const w = byDay.get(d.day.id);
    return {
      day: d,
      at: w?.at ?? null,
      sun: w?.sun ?? null,
      weather: w?.daily ?? null,
      events: eventsOn(d.city, d.date, spots(d.plans[0]?.items ?? [])).filter((e) => e.date === d.date),
    };
  });
  return {
    days,
    loading,
    summary: summarise(days.map((c) => ({ n: c.day.n, weather: c.weather, sunset: c.sun?.set ?? null }))),
    scale: tempScale(days.map((c) => c.weather)),
    sources: [...new Set(days.flatMap((c) => (c.weather ? [c.weather.source] : [])))],
    /** chances count any rain or snow, not only snow */
    anyFall: days.some((c) => c.weather && (c.weather.basis !== "normal" || c.weather.wet)),
    hasForecast: days.some((c) => c.weather?.basis === "forecast"),
  };
}
