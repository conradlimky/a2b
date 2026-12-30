import type { TravelMode } from "@/domain/types";
import type { LatLng } from "@/lib/geo";

/** Deep links that open turn-by-turn directions in a maps app. Plain URLs: no key needed. */
export interface NamedPoint extends LatLng {
  name: string;
}

/** The map apps links can open in. Amap (mainland China) is not one yet: its directions link has no way to say WGS-84. */
export type DirectionsId = "google" | "kakao";

export interface DirectionsLinkProvider {
  readonly id: DirectionsId;
  /** the most points one `routeUrl` link carries, ends included */
  readonly maxPoints: number;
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
  maxPoints: GOOGLE_MAX_WAYPOINTS + 2,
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
  maxPoints: 5,
  searchUrl: (words) => `https://map.kakao.com/link/search/${encodeURIComponent(words)}`,
  placeUrl(p) {
    return `https://map.kakao.com/link/map/${kname(p.name)},${ll(p)}`;
  },
  url(from, to, mode) {
    return `https://map.kakao.com/link/by/${KMODE[mode] ?? "traffic"}/${kname(from.name)},${ll(from)}/${kname(to.name)},${ll(to)}`;
  },
  routeUrl(points, mode) {
    if (points.length < 2 || points.length > this.maxPoints) return null;
    return `https://map.kakao.com/link/by/${KMODE[mode] ?? "traffic"}/${points.map((p) => `${kname(p.name)},${ll(p)}`).join("/")}`;
  },
};

const APPS: Record<DirectionsId, DirectionsLinkProvider> = { google: googleDirections, kakao: kakaoDirections };
export const directionsFor = (kind: DirectionsId): DirectionsLinkProvider => APPS[kind];

/** Where Google's directions are thin and people use another app; everywhere else it's Google. */
const BY_COUNTRY: Record<string, DirectionsId> = { KR: "kakao" };
/** The map app for a country (ISO code), whether or not any of its cities has a pack (D128). */
export const mapAppFor = (country: string | null | undefined): DirectionsId =>
  country && Object.hasOwn(BY_COUNTRY, country) ? BY_COUNTRY[country] : "google";
