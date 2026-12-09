import { cityPackAt } from "@/city-packs";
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

export interface WeatherProvider {
  readonly id: string;
  daily(at: LatLng, dates: string[]): Promise<DailyWeather[]>;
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
};

/** Open-Meteo forecast (free, no key; up to 16 days ahead). Falls back to normals beyond range. */
export const openMeteoWeather: WeatherProvider = {
  id: "open-meteo",
  async daily(at, dates) {
    if (!dates.length) return [];
    const sorted = [...dates].sort();
    const u = new URL("https://api.open-meteo.com/v1/forecast");
    u.search = new URLSearchParams({
      latitude: at.lat.toFixed(4),
      longitude: at.lng.toFixed(4),
      daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,snowfall_sum",
      timezone: "auto",
      start_date: sorted[0],
      end_date: sorted[sorted.length - 1],
    }).toString();
    const r = await fetch(u);
    if (!r.ok) return mockWeather.daily(at, dates);
    const j = (await r.json()) as { daily: Record<string, (number | string | null)[]> };
    const d = j.daily;
    return (d.time as string[]).map((date, k) => ({
      date,
      hi: Number(d.temperature_2m_max[k]),
      lo: Number(d.temperature_2m_min[k]),
      precipChance: d.precipitation_probability_max[k] == null ? null : Number(d.precipitation_probability_max[k]) / 100,
      snowCm: d.snowfall_sum[k] == null ? null : Number(d.snowfall_sum[k]),
      basis: "forecast" as const,
      source: "Open-Meteo",
    }));
  },
};
