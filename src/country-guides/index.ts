import { cityAt, packMeta } from "@/city-packs/meta";
import type { Trip } from "@/domain/types";
import { CITIES, countryOf } from "@/lib/cities";
import { haversineKm } from "@/lib/geo";

export type { CountryGuide } from "@/city-packs/types";
export { countryGuide, loadCountryGuide } from "./load";

/** A trip's centre this near a known city (km) is in that city's country. */
const NEAR_KM = 300;

/** The ISO code of the country a trip is in: its pack's, else the nearest known city's, else by time zone. */
export function countryOfTrip(trip: Pick<Trip, "cityPack" | "center" | "timezone">): string | null {
  const { center } = trip;
  const pack = packMeta(trip.cityPack) ?? (center ? cityAt(center) : null);
  if (pack) return pack.countryCode;
  if (center) {
    const [km, city] = CITIES.map((c) => [haversineKm(center, c), c] as const).sort((a, b) => a[0] - b[0])[0];
    if (km <= NEAR_KM) return city.countryCode;
  }
  return countryOf(trip.timezone);
}
