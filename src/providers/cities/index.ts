/**
 * City search for a new trip: what each place needs (centre, time zone, currency). The built-in
 * list needs no network; Open-Meteo's geocoder (free, no key) adds the rest of the world.
 */
import type { Destination } from "@/domain/trip-ops";
import { searchCities } from "@/lib/cities";
import { currencyOf } from "@/lib/currency-of";

export interface CitySearch {
  readonly id: string;
  /** best match first; never throws (no connection = the built-in cities) */
  search(q: string): Promise<Destination[]>;
}

export const builtInCities: CitySearch = { id: "mock", search: async (q) => searchCities(q) };

interface Hit {
  id: number;
  name: string;
  country?: string;
  country_code?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  feature_code?: string;
}

const key = (c: Destination) => `${c.name.toLowerCase()}|${c.countryCode}`;

export const openMeteoCities: CitySearch = {
  id: "open-meteo",
  async search(q) {
    const known = searchCities(q);
    if (q.trim().length < 2) return known;
    const u = new URL("https://geocoding-api.open-meteo.com/v1/search");
    u.search = new URLSearchParams({ name: q.trim(), count: "10", language: "en", format: "json" }).toString();
    try {
      const r = await fetch(u);
      if (!r.ok) return known;
      const { results = [] } = (await r.json()) as { results?: Hit[] };
      const seen = new Set(known.map(key));
      const more = results.flatMap((h): Destination[] => {
        // towns, cities and islands; one of each name per country
        if (!h.country || !h.country_code || !h.timezone || !/^(PPL|ISL)/.test(h.feature_code ?? "")) return [];
        const c = {
          id: `om-${h.id}`, name: h.name, country: h.country, countryCode: h.country_code, lat: h.latitude, lng: h.longitude,
          timezone: h.timezone, currency: currencyOf(h.country_code),
        };
        if (seen.has(key(c))) return [];
        seen.add(key(c));
        return [c];
      });
      return [...known, ...more].slice(0, 6);
    } catch {
      return known;
    }
  },
};
