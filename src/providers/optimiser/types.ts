import type { LatLng } from "@/lib/geo";
import type { RoutableMode } from "../routing/types";

export interface OptimiseStop {
  id: string;
  location: LatLng;
  /** a locked stop keeps its position in the order */
  locked: boolean;
}

export interface OptimiseRequest {
  stops: OptimiseStop[];
  mode: RoutableMode;
  /** start/end points that are not stops themselves (e.g. that night's lodging) */
  start?: LatLng | null;
  end?: LatLng | null;
  /** keep the first / last stop where it is */
  fixFirst?: boolean;
  fixLast?: boolean;
}

export interface OptimiseResult {
  order: string[];
  seconds: number;
  /** seconds for the order as given, for the "time saved" preview */
  originalSeconds: number;
  provider: string;
}

export interface RouteOptimiser {
  readonly id: string;
  optimise(req: OptimiseRequest): Promise<OptimiseResult>;
}
