import type { TravelMode } from "@/domain/types";
import type { LatLng } from "@/lib/geo";

/** Deep links that open turn-by-turn directions in a maps app. Plain URLs: no key needed. */
export interface NamedPoint extends LatLng {
  name: string;
}

export interface DirectionsLinkProvider {
  readonly id: "google" | "kakao";
  url(from: NamedPoint, to: NamedPoint, mode: TravelMode): string;
  /** multi-stop route for a whole day; null when the provider can't do it */
  routeUrl(points: NamedPoint[], mode: TravelMode): string | null;
  /** the place itself in the maps app */
  placeUrl(p: NamedPoint): string;
  /** a search in the maps app, e.g. a shop by name */
  searchUrl(words: string): string;
}

const GMODE: Partial<Record<TravelMode, string>> = { walk: "walking", drive: "driving", transit: "transit", cycle: "bicycling" };
const ll = (p: LatLng) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

/** Google Maps URLs API. Waypoints are capped at 9 per link, so long days are split by the caller. */
export const GOOGLE_MAX_WAYPOINTS = 9;
export const googleDirections: DirectionsLinkProvider = {
  id: "google",
  searchUrl: (words) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(words)}`,
  placeUrl(p) {
    const u = new URL("https://www.google.com/maps/search/");
    u.searchParams.set("api", "1");
    u.searchParams.set("query", ll(p));
    return u.toString();
  },
  url(from, to, mode) {
    const u = new URL("https://www.google.com/maps/dir/");
    u.searchParams.set("api", "1");
    u.searchParams.set("origin", ll(from));
    u.searchParams.set("destination", ll(to));
    const m = GMODE[mode];
    if (m) u.searchParams.set("travelmode", m);
    return u.toString();
  },
  routeUrl(points, mode) {
    if (points.length < 2) return null;
    const mid = points.slice(1, -1);
    if (mid.length > GOOGLE_MAX_WAYPOINTS) return null;
    const u = new URL(this.url(points[0], points[points.length - 1], mode));
    if (mid.length) u.searchParams.set("waypoints", mid.map(ll).join("|"));
    return u.toString();
  },
};

/** Kakao Map link-by format (works well in South Korea, where Google directions are limited). */
const KMODE: Partial<Record<TravelMode, string>> = { walk: "foot", drive: "car", transit: "traffic", cycle: "bicycle" };
const kname = (s: string) => encodeURIComponent(s.replace(/[,/]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40).trim());
export const kakaoDirections: DirectionsLinkProvider = {
  id: "kakao",
  searchUrl: (words) => `https://map.kakao.com/link/search/${encodeURIComponent(words)}`,
  placeUrl(p) {
    return `https://map.kakao.com/link/map/${kname(p.name)},${ll(p)}`;
  },
  url(from, to, mode) {
    return `https://map.kakao.com/link/by/${KMODE[mode] ?? "traffic"}/${kname(from.name)},${ll(from)}/${kname(to.name)},${ll(to)}`;
  },
  routeUrl(points, mode) {
    if (points.length < 2 || points.length > 5) return null;
    return `https://map.kakao.com/link/by/${KMODE[mode] ?? "traffic"}/${points.map((p) => `${kname(p.name)},${ll(p)}`).join("/")}`;
  },
};

export const directionsFor = (kind: "google" | "kakao"): DirectionsLinkProvider => (kind === "kakao" ? kakaoDirections : googleDirections);
