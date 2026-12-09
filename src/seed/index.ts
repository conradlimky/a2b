import type { TripBundle } from "@/domain/types";
import { buildJapanSeed } from "./japan";
import { buildSeoulSeed } from "./seoul";

export { SEOUL_TRIP_ID } from "./seoul";
export { JAPAN_TRIP_ID } from "./japan";

/** All seed trips, Seoul first. Fresh objects on every call so callers can mutate safely. */
export const buildSeeds = (): TripBundle[] => [buildSeoulSeed(), buildJapanSeed()];
