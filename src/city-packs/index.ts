/**
 * City packs, loaded only when a trip, a stop or a search is in that city (D124). `loadCityPack`
 * fetches; `cityPackById` / `cityPackAt` read what has arrived and never wait, so anything that
 * needs a pack waits for it first (`useTripView`, the providers).
 */
import { GUIDE_LOADERS, loadCountryGuide } from "@/country-guides/load";
import type { TripBundle } from "@/domain/types";
import type { LatLng } from "@/lib/geo";
import { buildCityPack } from "./build";
import { PACK_LOADERS } from "./generated";
import { lazyCache } from "./lazy";
import { cityAt, packMeta } from "./meta";
import { hasShops, loadShops } from "./shops";
import type { CityPack, RawRoute } from "./types";

export type { CityPack } from "./types";
export { cityAt, fareCurrency, packMeta } from "./meta";

/** Routes kept beside a pack's own, loaded with it and never before. */
const OWN_ROUTES: Record<string, () => Promise<Record<string, RawRoute>>> = {
  seoul: () => import("./own-seoul").then((m) => m.routes),
};

const packs = lazyCache<CityPack>(async (id) => {
  if (!Object.hasOwn(PACK_LOADERS, id)) return null;
  const country = packMeta(id)?.countryCode;
  const [data, guide, shops, own] = await Promise.all([
    PACK_LOADERS[id](),
    loadCountryGuide(country),
    loadShops(id),
    Object.hasOwn(OWN_ROUTES, id) ? OWN_ROUTES[id]().catch(() => undefined) : undefined,
  ]);
  // a guide that exists but didn't arrive: try the whole pack again later, or its holidays would be missing for good
  if (!guide && country && Object.hasOwn(GUIDE_LOADERS, country)) return null;
  if (!shops && hasShops(id)) return null;
  return buildCityPack(data, guide, own);
});

/** The pack, fetched if need be. Null: there is none, or it couldn't be fetched just now. */
export const loadCityPack = packs.load;
export const loadPackAt = (p: LatLng) => loadCityPack(cityAt(p)?.id);

/** The pack if it has been loaded. */
export const cityPackById = packs.get;
/** The loaded pack whose area contains a point, if any. */
export const cityPackAt = (p: LatLng): CityPack | null => cityPackById(cityAt(p)?.id);

/** The trip's own city: the one it was made for, else the one around its centre (D127). */
export const tripPackId = (trip: Pick<TripBundle["trip"], "cityPack" | "center">): string | null =>
  packMeta(trip.cityPack)?.id ?? (trip.center ? cityAt(trip.center)?.id ?? null : null);

/** Every pack a trip touches: its own city's, and the one around each located stop and booking. */
export function packIdsFor(bundle: Pick<TripBundle, "trip" | "items" | "reservations">): string[] {
  const ids = new Set<string>();
  const own = tripPackId(bundle.trip);
  if (own) ids.add(own);
  for (const { lat, lng } of [...bundle.items, ...bundle.reservations]) {
    const id = lat != null && lng != null ? cityAt({ lat, lng })?.id : null;
    if (id) ids.add(id);
  }
  return [...ids].sort();
}
