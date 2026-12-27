import type { TravelMode } from "@/domain/types";
import type { LatLng } from "@/lib/geo";
import type { RouteStep } from "@/city-packs/types";

export type RoutableMode = Extract<TravelMode, "walk" | "drive" | "transit" | "cycle">;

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
  /** "estimate" = from the straight-line distance (usual.ts); "known" = a stored real route, "routed" = along real streets */
  quality: "estimate" | "known" | "routed";
  provider: string;
  /** a stand-in: the server couldn't be asked just now, so it's worth asking again later */
  retry?: true;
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
