/** How long a journey usually takes, from its straight-line distance, for when no route is known. */
import type { RoutableMode } from "./types";

/** Streets are longer than straight lines. */
export const DETOUR = 1.3;
/** Average door-to-door speeds, km/h. */
export const SPEED_KMH: Record<Exclude<RoutableMode, "transit">, number> = { walk: 4.5, cycle: 14, drive: 35 };

/**
 * Minutes door to door. Public transport is fitted to the city pack's 64 real journeys from Kakao
 * Map (0.4 to 153 km): a quarter of an hour of walking and waiting, then 3.5 minutes a km in the
 * city and 0.9 beyond it. Where walking is quicker, people walk.
 */
export function usualMinutes(mode: RoutableMode, km: number): number {
  if (mode !== "transit") return ((km * DETOUR) / SPEED_KMH[mode]) * 60;
  return Math.min(usualMinutes("walk", km), 15 + 3.5 * Math.min(km, 14) + 0.9 * Math.max(0, km - 14));
}
