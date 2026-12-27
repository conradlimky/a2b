import type { TravelMode } from "@/domain/types";
import type { LatLng } from "@/lib/geo";
import type { RouteStep } from "@/city-packs/types";

export type RoutableMode = Extract<TravelMode, "walk" | "drive" | "transit" | "cycle">;

/** Average door-to-door speeds (km/h) used for estimates, as in the prototype. */
export const SPEED_KMH: Record<RoutableMode, number> = { walk: 4.5, cycle: 14, transit: 20, drive: 35 };

/** Closer than this (km), people walk even where they usually take the train. */
export const WALK_KM = 1.2;

export interface RouteResult {
  seconds: number;
  meters: number;
  /** [lat, lng] pairs; a straight segment when the provider has no geometry */
  path: [number, number][];
  /** estimated fare in local currency, when known */
  fare: number | null;
  steps: RouteStep[];
  /** "estimate" = straight line × 1.3 at an average speed; "known" = a stored real route, "routed" = along real streets */
  quality: "estimate" | "known" | "routed";
  provider: string;
}

export interface RouteRequest {
  from: LatLng;
  to: LatLng;
  mode: RoutableMode;
  /** departure, minutes after local midnight (affects fares and transit) */
  departMinutes?: number | null;
}

export interface RoutingProvider {
  readonly id: string;
  /** the best answer without waiting: what `route` already found, else an estimate */
  now(req: RouteRequest): RouteResult;
  route(req: RouteRequest): Promise<RouteResult | null>;
  /** seconds[i][j] from points[i] to points[j] */
  matrix(points: LatLng[], mode: RoutableMode): Promise<number[][]>;
}
