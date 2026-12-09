"use client";
/**
 * Weather for every day of the trip, fetched once per place (daily figures and, in forecast
 * range, hourly ones) and shared by the day graphs and the Conditions tab.
 */
import { useQueries } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { cityPackAt } from "@/city-packs";
import type { CityPack } from "@/city-packs/types";
import { dayLocation, placeKey } from "@/domain/conditions";
import type { HourWeather } from "@/domain/day-graph";
import type { TripView } from "@/features/planner/derive";
import type { LatLng } from "@/lib/geo";
import { sunTimes, type SunDay } from "@/lib/sun";
import { providers } from "@/providers/registry";
import type { DailyWeather } from "@/providers/weather";

export interface DayWeather {
  at: LatLng | null;
  /** the city pack covering the day's location (rush hours, events), else null */
  city: CityPack | null;
  sun: SunDay | null;
  daily: DailyWeather | null;
  hours: HourWeather[] | null;
}

interface TripWeatherValue {
  byDay: Map<string, DayWeather>;
  loading: boolean;
}

const Ctx = createContext<TripWeatherValue>({ byDay: new Map(), loading: false });

export function TripWeather({ view, children }: { view: TripView; children: ReactNode }) {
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
  const entries = [...groups];
  const daily = useQueries({
    queries: entries.map(([key, g]) => ({
      queryKey: ["weather", weather.id, key, g.dates.join(",")],
      queryFn: () => weather.daily(g.at, g.dates),
      staleTime: 3 * 3600_000,
    })),
  });
  const hourly = useQueries({
    queries: entries.map(([key, g]) => ({
      queryKey: ["weather-hourly", weather.id, key, g.dates.join(",")],
      queryFn: () => weather.hourly(g.at, g.dates),
      staleTime: 3 * 3600_000,
    })),
  });
  const stamp = [...daily, ...hourly].map((r) => r.dataUpdatedAt).join(",");
  const value = useMemo<TripWeatherValue>(() => {
    const idx = new Map(entries.map(([k], n) => [k, n]));
    const byDay = new Map<string, DayWeather>();
    for (const { d, at } of located) {
      const n = at ? idx.get(placeKey(at)) : undefined;
      const date = d.date;
      byDay.set(d.day.id, {
        at,
        city: at ? cityPackAt(at) : view.city,
        sun: at && date ? sunTimes(date, at.lat, at.lng, d.tz) : d.sun,
        daily: (n != null && date && daily[n]?.data?.find((w) => w.date === date)) || null,
        hours: (n != null && date && hourly[n]?.data?.find((w) => w.date === date)?.hours) || null,
      });
    }
    return { byDay, loading: daily.some((r) => r.isPending) };
    // the query results change identity every render; `stamp` tracks their data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, stamp]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTripWeather = () => useContext(Ctx);
export const useDayWeather = (dayId: string): DayWeather | null => useContext(Ctx).byDay.get(dayId) ?? null;
