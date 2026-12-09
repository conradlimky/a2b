/**
 * A day's route as maps links (M10). Google takes 9 waypoints per link, Kakao 5 points, so long
 * days are split into parts that share their end points.
 */
import type { TravelMode } from "@/domain/types";
import type { PlanView } from "@/features/planner/derive";
import { GOOGLE_MAX_WAYPOINTS, type DirectionsLinkProvider, type NamedPoint } from "@/providers/directions";

const MAX_POINTS = { google: GOOGLE_MAX_WAYPOINTS + 2, kakao: 5 } as const;

/** Overlapping chunks of at most `size` points: [0..size-1], [size-1..], … */
export function chunks<T>(xs: T[], size: number): T[][] {
  if (xs.length < 2) return [];
  const out: T[][] = [];
  for (let i = 0; i < xs.length - 1; i += size - 1) out.push(xs.slice(i, i + size));
  return out;
}

/** Transit links can't carry waypoints in Google, so a multi-stop day lets the app choose the mode. */
const routeMode = (m: TravelMode): TravelMode => (m === "walk" || m === "drive" || m === "cycle" ? m : "none");

export function dayRouteLinks(plan: PlanView, provider: DirectionsLinkProvider): string[] {
  const pts: NamedPoint[] = plan.items.filter((i) => i.lat != null && i.lng != null).map((i) => ({ name: i.name, lat: i.lat!, lng: i.lng! }));
  const modes = plan.items.map((i) => i.travelModeToNext);
  const mode = routeMode(modes.every((m) => m === modes[0]) ? (modes[0] ?? "none") : "none");
  return chunks(pts, MAX_POINTS[provider.id]).map((c) => provider.routeUrl(c, mode)).filter((u): u is string => !!u);
}
