/** Shop branches kept beside a pack (shops.json), fetched with it and never before. */
import type { LatLng } from "@/lib/geo";
import { SHOPS_LOADERS } from "./generated";
import { lazyCache } from "./lazy";
import type { PackShops } from "./types";

export const hasShops = (id: string) => Object.hasOwn(SHOPS_LOADERS, id);

const shops = lazyCache<PackShops>(async (id) => (hasShops(id) ? SHOPS_LOADERS[id]() : null));

export const loadShops = shops.load;

/** A shop's known branches in every city loaded so far; never waits. */
export const shopBranches = (shop: string): LatLng[] =>
  Object.keys(SHOPS_LOADERS).flatMap((id) => (shops.get(id)?.branches[shop] ?? []).map(([lat, lng]) => ({ lat, lng })));
