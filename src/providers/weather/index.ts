import { cityPackAt } from "@/city-packs";
import type { HourWeather } from "@/domain/day-graph";
import type { LatLng } from "@/lib/geo";

export interface DailyWeather {
  date: string;
  hi: number;
  lo: number;
  /** 0–1 */
  precipChance: number | null;
  snowCm: number | null;
  /** "forecast" from a live model, "normal" from climate averages */
  basis: "forecast" | "normal";
  source: string;
}

/** 24 hourly values (00:00–23:00 local) for one date, from a live forecast. */
export interface HourlyWeather {
  date: string;
  hours: HourWeather[];
}

export interface WeatherProvider {
  readonly id: string;
  daily(at: LatLng, dates: string[]): Promise<DailyWeather[]>;
  /** live hourly data for the dates in forecast range; none from normals */
  hourly(at: LatLng, dates: string[]): Promise<HourlyWeather[]>;
}

/** Climate normals from the city pack (KMA first), with a snowy-day share as the chance. */
export const mockWeather: WeatherProvider = {
  id: "mock",
  async daily(at, dates) {
    const city = cityPackAt(at);
    return dates.flatMap((date) => {
      const month = Number(date.slice(5, 7));
      const n = city?.normals[month]?.[0];
      if (!n) return [];
      const days = new Date(Date.UTC(Number(date.slice(0, 4)), month, 0)).getUTCDate();
      const snow = city?.snowDays[month];
      return [{ date, hi: n.hi, lo: n.lo, precipChance: snow != null ? snow / days : null, snowCm: null, basis: "normal" as const, source: `${n.source} 1991–2020 normals` }];
    });
  },
  async hourly() {
    return [];
  },
};

/** Open-Meteo forecasts 16 days from today; earlier and later dates use normals. */
export const FORECAST_DAYS = 16;

export function inForecastRange(dates: string[], today: string): { forecast: string[]; other: string[] } {
  const last = new Date(Date.parse(`${today}T00:00:00Z`) + (FORECAST_DAYS - 1) * 864e5).toISOString().slice(0, 10);
  const forecast = dates.filter((d) => d >= today && d <= last);
  return { forecast, other: dates.filter((d) => !forecast.includes(d)) };
}

/** Open-Meteo forecast (free, no key). Dates out of range, or no connection, fall back to normals. */
export const openMeteoWeather: WeatherProvider = {
  id: "open-meteo",
  async daily(at, dates) {
    if (!dates.length) return [];
    const { forecast, other } = inForecastRange([...dates].sort(), new Date().toISOString().slice(0, 10));
    if (!forecast.length) return mockWeather.daily(at, other);
    const u = new URL("https://api.open-meteo.com/v1/forecast");
    u.search = new URLSearchParams({
      latitude: at.lat.toFixed(4),
      longitude: at.lng.toFixed(4),
      daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,snowfall_sum",
      timezone: "auto",
      start_date: forecast[0],
      end_date: forecast[forecast.length - 1],
    }).toString();
    try {
      const r = await fetch(u);
      if (!r.ok) throw new Error(`open-meteo ${r.status}`);
      const j = (await r.json()) as { daily: Record<string, (number | string | null)[]> };
      const d = j.daily;
      const live = (d.time as string[]).flatMap((date, k) => {
        const hi = d.temperature_2m_max[k];
        const lo = d.temperature_2m_min[k];
        // the last day can come back empty (west of UTC it isn't fully forecast yet): not 0°
        if (hi == null || lo == null) return [];
        const p = d.precipitation_probability_max[k];
        const snow = d.snowfall_sum[k];
        return [{ date, hi: Number(hi), lo: Number(lo), precipChance: p == null ? null : Number(p) / 100, snowCm: snow == null ? null : Number(snow), basis: "forecast" as const, source: "Open-Meteo" }];
      });
      const got = new Set(live.map((w) => w.date));
      const normals = await mockWeather.daily(at, [...forecast.filter((x) => !got.has(x)), ...other]);
      return [...live, ...normals].sort((x, y) => x.date.localeCompare(y.date));
    } catch {
      return mockWeather.daily(at, dates);
    }
  },
  async hourly(at, dates) {
    const { forecast } = inForecastRange([...dates].sort(), new Date().toISOString().slice(0, 10));
    if (!forecast.length) return [];
    const u = new URL("https://api.open-meteo.com/v1/forecast");
    u.search = new URLSearchParams({
      latitude: at.lat.toFixed(4),
      longitude: at.lng.toFixed(4),
      hourly: "temperature_2m,apparent_temperature,precipitation,snowfall,cloud_cover",
      timezone: "auto",
      start_date: forecast[0],
      end_date: forecast[forecast.length - 1],
    }).toString();
    try {
      const r = await fetch(u);
      if (!r.ok) return [];
      const j = (await r.json()) as { hourly: Record<string, (number | string | null)[]> };
      return hourlyFrom(j.hourly);
    } catch {
      return [];
    }
  },
};

/** Groups Open-Meteo's flat hourly arrays into days of 24 hours. */
export function hourlyFrom(h: Record<string, (number | string | null)[]>): HourlyWeather[] {
  const byDate = new Map<string, HourWeather[]>();
  (h.time as string[]).forEach((iso, k) => {
    const num = (key: string) => (h[key]?.[k] == null ? null : Number(h[key][k]));
    const t = num("temperature_2m");
    if (t == null) return;
    const date = iso.slice(0, 10);
    byDate.set(date, [...(byDate.get(date) ?? []), { t, feels: num("apparent_temperature"), p: num("precipitation") ?? 0, snow: num("snowfall"), cloud: num("cloud_cover") }]);
  });
  return [...byDate].filter(([, hs]) => hs.length === 24).map(([date, hours]) => ({ date, hours }));
}
