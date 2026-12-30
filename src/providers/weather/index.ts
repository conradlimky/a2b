import { loadPackAt } from "@/city-packs";
import { normalChance } from "@/domain/conditions";
import type { HourWeather } from "@/domain/day-graph";
import type { LatLng } from "@/lib/geo";

export interface DailyWeather {
  date: string;
  hi: number;
  lo: number;
  /** 0–1 */
  precipChance: number | null;
  snowCm: number | null;
  /** "forecast" from a live model, "normal" from climate averages (chance = snow), "past" from recent years' records (chance = any rain or snow) */
  basis: "forecast" | "normal" | "past";
  /** a "normal" whose chance counts days with any rain or snow: the month has no snowy days to speak of */
  wet?: true;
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

/** Whose chance counts any rain or snow, not only snow: past records, or long-run averages ("typical") of wet days. */
export const anyFall = (w: DailyWeather | null | undefined): boolean | "typical" => w?.basis === "past" || (w?.basis === "normal" && !!w.wet && "typical");

/** Climate normals from the city pack (the national weather service first), with the share of snowy or wet days as the chance. */
export const mockWeather: WeatherProvider = {
  id: "mock",
  async daily(at, dates) {
    const city = await loadPackAt(at);
    return dates.flatMap((date) => {
      const month = Number(date.slice(5, 7));
      const n = city?.normals[month]?.[0];
      if (!n) return [];
      const fall = normalChance(n, new Date(Date.UTC(Number(date.slice(0, 4)), month, 0)).getUTCDate());
      return [{ date, hi: n.hi, lo: n.lo, precipChance: fall?.chance ?? null, snowCm: null, basis: "normal" as const, source: n.label, ...(fall?.anyFall && { wet: true as const }) }];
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

const DAY = 864e5;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const ms = (date: string) => Date.parse(`${date}T00:00:00Z`);
/** the same date `years` earlier (29 Feb becomes 1 Mar) */
const back = (date: string, years: number) => iso(Date.UTC(Number(date.slice(0, 4)) - years, Number(date.slice(5, 7)) - 1, Number(date.slice(8))));

export const PAST_YEARS = 5;
/** days either side of the date that count towards its average */
const NEAR = 3;

/**
 * Typical weather where no city pack has climate normals: the average of the last five years'
 * records around each date (Open-Meteo's archive: free, no key).
 */
export async function pastWeather(at: LatLng, dates: string[], today: string): Promise<DailyWeather[]> {
  if (!dates.length) return [];
  const sorted = [...dates].sort();
  const from = iso(ms(sorted[0]) - NEAR * DAY);
  const to = iso(ms(sorted[sorted.length - 1]) + NEAR * DAY);
  // records lag by a few days
  let first = 0;
  while (back(to, first) > iso(ms(today) - 7 * DAY)) first++;
  const years = Array.from({ length: PAST_YEARS }, (_, k) => first + k);
  const records = await Promise.all(
    years.map(async (y) => {
      const u = new URL("https://archive-api.open-meteo.com/v1/archive");
      u.search = new URLSearchParams({
        latitude: at.lat.toFixed(4),
        longitude: at.lng.toFixed(4),
        daily: "temperature_2m_max,temperature_2m_min,precipitation_sum",
        timezone: "auto",
        start_date: back(from, y),
        end_date: back(to, y),
      }).toString();
      try {
        const r = await fetch(u);
        if (!r.ok) return null;
        const { daily: d } = (await r.json()) as { daily: Record<string, (number | string | null)[]> };
        return new Map((d.time as string[]).map((t, k) => [t, { hi: d.temperature_2m_max[k], lo: d.temperature_2m_min[k], wet: d.precipitation_sum[k] }]));
      } catch {
        return null;
      }
    }),
  );
  const mean = (l: number[]) => Math.round((l.reduce((a, b) => a + b, 0) / l.length) * 10) / 10;
  return dates.flatMap((date) => {
    const near = records.flatMap((r, k) =>
      Array.from({ length: 2 * NEAR + 1 }, (_, n) => r?.get(iso(ms(back(date, years[k])) + (n - NEAR) * DAY))).filter((x) => x?.hi != null && x.lo != null),
    );
    if (!near.length) return [];
    const wet = near.filter((x) => Number(x!.wet ?? 0) >= 1).length;
    return [{
      date, hi: mean(near.map((x) => Number(x!.hi))), lo: mean(near.map((x) => Number(x!.lo))), precipChance: wet / near.length, snowCm: null,
      basis: "past" as const, source: `Open-Meteo records, ${PAST_YEARS} years`,
    }];
  });
}

/** Dates without a forecast: the city's climate normals, else recent years' records. */
async function typical(at: LatLng, dates: string[]): Promise<DailyWeather[]> {
  const normals = await mockWeather.daily(at, dates);
  const got = new Set(normals.map((w) => w.date));
  return [...normals, ...(await pastWeather(at, dates.filter((d) => !got.has(d)), iso(Date.now())))];
}

/** Open-Meteo forecast (free, no key). Dates out of range, or no connection, fall back to typical weather. */
export const openMeteoWeather: WeatherProvider = {
  id: "open-meteo",
  async daily(at, dates) {
    if (!dates.length) return [];
    const { forecast, other } = inForecastRange([...dates].sort(), new Date().toISOString().slice(0, 10));
    if (!forecast.length) return typical(at, other);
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
      const normals = await typical(at, [...forecast.filter((x) => !got.has(x)), ...other]);
      return [...live, ...normals].sort((x, y) => x.date.localeCompare(y.date));
    } catch {
      return typical(at, dates);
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

/**
 * Groups Open-Meteo's flat hourly arrays into days of 24 hours. Its rain and snow at 15:00 are what
 * fell from 14:00 to 15:00, so each hour takes the next one's: ours is what falls from then on.
 */
export function hourlyFrom(h: Record<string, (number | string | null)[]>): HourlyWeather[] {
  const byDate = new Map<string, HourWeather[]>();
  (h.time as string[]).forEach((iso, k) => {
    const num = (key: string, at = k) => (h[key]?.[at] == null ? null : Number(h[key][at]));
    const t = num("temperature_2m");
    if (t == null) return;
    const date = iso.slice(0, 10);
    byDate.set(date, [...(byDate.get(date) ?? []), { t, feels: num("apparent_temperature"), p: num("precipitation", k + 1) ?? 0, snow: num("snowfall", k + 1), cloud: num("cloud_cover") }]);
  });
  return [...byDate].filter(([, hs]) => hs.length === 24).map(([date, hours]) => ({ date, hours }));
}
