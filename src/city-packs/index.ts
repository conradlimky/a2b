import { haversineKm, type LatLng } from "@/lib/geo";
import { seoul } from "./seoul";
import type { CityPack } from "./types";

export type { CityPack } from "./types";

export const CITY_PACKS: Record<string, CityPack> = { seoul };

export const cityPackById = (id: string | null | undefined): CityPack | null => (id ? CITY_PACKS[id] ?? null : null);

/** The pack whose area contains a point, if any. */
export const cityPackAt = (p: LatLng): CityPack | null =>
  Object.values(CITY_PACKS).find((c) => haversineKm(p, c.center) <= c.radiusKm) ?? null;
