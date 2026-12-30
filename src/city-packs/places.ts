/**
 * A pack's places as the places provider hands them out (D126): fetched the first time a search,
 * a stop or an idea is in that city, kept, and never an error (a city whose places aren't written
 * yet, or that couldn't be fetched, has none).
 */
import { haversineKm, type LatLng } from "@/lib/geo";
import type { PlaceDetails } from "@/providers/places/types";
import { PACK_META, PLACES_LOADERS } from "./generated";
import { lazyCache } from "./lazy";
import { packMeta } from "./meta";
import type { PackMeta, PackPlace } from "./types";

export const packRef = (city: string, place: string) => `pack:${city}/${place}`;
/** "pack:tokyo/senso-ji" → "tokyo" */
export const packOfRef = (ref: string): PackMeta | null => packMeta(/^pack:([^/]+)\//.exec(ref)?.[1]);

const toDetails = (city: PackMeta, p: PackPlace): PlaceDetails => ({
  provider: "pack",
  providerPlaceId: packRef(city.id, p.id),
  name: p.name,
  nameLocal: p.local ?? null,
  location: { lat: p.lat, lng: p.lng },
  address: p.address ?? "",
  kind: p.kind,
  types: [p.kind],
  openingHours: p.hours?.length ? { timezone: city.timezone, periods: p.hours.flatMap(([days, open, close]) => days.map((day) => ({ day, open, close }))) } : null,
  rating: null,
  ratingCount: null,
  priceLevel: null,
  phone: null,
  website: p.website ?? null,
  photoRefs: [],
  mapsUrl: null,
  visit: { minutes: p.minutes, cost: p.cost ?? null, currency: city.currency, indoor: !!p.indoor, hoursNote: p.hoursNote ?? "", sources: p.sources ?? [] },
});

const places = lazyCache<PlaceDetails[]>(async (id) => {
  const city = packMeta(id);
  if (!city || !Object.hasOwn(PLACES_LOADERS, id)) return null;
  // a file someone is still writing may hold half a place
  return (await PLACES_LOADERS[id]()).filter((p) => p?.id && p.name && Number.isFinite(p.lat) && Number.isFinite(p.lng)).map((p) => toDetails(city, p));
});

/** A city's places; [] when it has none or they couldn't be fetched just now. */
export const packPlaces = async (id: string | null | undefined): Promise<PlaceDetails[]> => (await places.load(id)) ?? [];

/** The places of every pack whose area comes within `km` of a point. */
export const packPlacesNear = async (at: LatLng, km = 100): Promise<PlaceDetails[]> =>
  (await Promise.all(PACK_META.filter((m) => haversineKm(at, m.center) <= Math.max(km, m.radiusKm)).map((m) => packPlaces(m.id)))).flat();

/** One place by what a stop keeps in `placeRef`. */
export const packPlace = async (ref: string): Promise<PlaceDetails | null> =>
  (await packPlaces(packOfRef(ref)?.id)).find((p) => p.providerPlaceId === ref) ?? null;
