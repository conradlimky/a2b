/** Which map app a link opens in (D127, D128): the country the point is in, else the day's, else the trip's. */
import { countryOfTrip } from "@/country-guides";
import type { Trip } from "@/domain/types";
import type { LatLng } from "@/lib/geo";
import { mapAppFor, type DirectionsId } from "@/providers/directions";
import type { DayView } from "./derive";

type TripPlace = Pick<Trip, "cityPack" | "center" | "timezone">;
type Point = { lat: number | null; lng: number | null };

export function mapAppAt(trip: TripPlace, at: Point | null | undefined, day?: Pick<DayView, "city"> | null): DirectionsId {
  const here = at?.lat != null && at.lng != null ? countryOfTrip({ cityPack: null, center: { lat: at.lat, lng: at.lng } as LatLng, timezone: "" }) : null;
  return mapAppFor(here ?? day?.city?.country ?? countryOfTrip(trip));
}

/** A day's app: where its first located stop is. */
export const dayMapApp = (trip: TripPlace, day: Pick<DayView, "city">, items: Point[]): DirectionsId =>
  mapAppAt(trip, items.find((i) => i.lat != null && i.lng != null), day);
