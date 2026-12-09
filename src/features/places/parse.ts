/**
 * Turn what someone pasted into the place box into a location:
 * "37.5446, 127.0581", a Google Maps link or a Kakao Map link. Pure; no network.
 * Short links (maps.app.goo.gl, kko.to) need a redirect lookup and are reported as `unresolved`.
 */
import type { LatLng } from "@/lib/geo";

export type ParsedInput =
  | { kind: "coords"; location: LatLng }
  | { kind: "link"; provider: "google" | "kakao"; name: string | null; location: LatLng | null; placeId: string | null }
  | { kind: "unresolved"; provider: "google" | "kakao"; url: string };

const valid = (lat: number, lng: number): LatLng | null =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0) ? { lat, lng } : null;

const COORDS = /^\s*\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?\s*$/;

export function parseCoords(text: string): LatLng | null {
  const m = COORDS.exec(text);
  return m ? valid(Number(m[1]), Number(m[2])) : null;
}

const decode = (s: string) => {
  try {
    return decodeURIComponent(s.replace(/\+/g, " ")).trim();
  } catch {
    return s.trim();
  }
};

function google(url: URL): ParsedInput {
  const path = url.pathname;
  const href = decode(url.href);
  // the place's own pin (!3d lat !4d lng) beats the viewport centre (@lat,lng)
  const pin = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(href);
  const at = /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(href);
  const q = url.searchParams.get("q") ?? url.searchParams.get("query") ?? url.searchParams.get("destination") ?? url.searchParams.get("ll");
  const qCoords = q ? parseCoords(q) : null;
  const name = /\/place\/([^/@]+)/.exec(path)?.[1];
  const location = (pin && valid(+pin[1], +pin[2])) || qCoords || (at && valid(+at[1], +at[2])) || null;
  const placeId = url.searchParams.get("query_place_id") ?? url.searchParams.get("place_id") ?? /!1s(ChIJ[\w-]+)/.exec(href)?.[1] ?? null;
  return { kind: "link", provider: "google", name: name ? decode(name) : q && !qCoords ? q : null, location, placeId };
}

function kakao(url: URL): ParsedInput {
  // map.kakao.com/link/map/Name,lat,lng · /link/to/Name,lat,lng · /link/by/walk/A,lat,lng/B,lat,lng (last stop wins)
  const parts = decode(url.pathname).split("/").filter(Boolean);
  if (parts[0] === "link") {
    const last = parts.at(-1) ?? "";
    const m = /^(.*),(-?\d+\.\d+),(-?\d+\.\d+)$/.exec(last);
    if (m) return { kind: "link", provider: "kakao", name: m[1] || null, location: valid(+m[2], +m[3]), placeId: null };
    if (parts[1] === "map" && /^\d+$/.test(last)) return { kind: "link", provider: "kakao", name: null, location: null, placeId: last };
  }
  // place.map.kakao.com/12345
  if (url.hostname.startsWith("place.") && /^\d+$/.test(parts[0] ?? "")) return { kind: "link", provider: "kakao", name: null, location: null, placeId: parts[0] };
  const q = url.searchParams.get("q");
  return { kind: "link", provider: "kakao", name: q ? decode(q) : null, location: null, placeId: null };
}

export function parsePlaceInput(text: string): ParsedInput | null {
  const coords = parseCoords(text);
  if (coords) return { kind: "coords", location: coords };
  const raw = text.trim();
  if (!/^https?:\/\//i.test(raw)) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, "");
  if (host === "maps.app.goo.gl" || host === "goo.gl") return { kind: "unresolved", provider: "google", url: raw };
  if (host === "kko.to") return { kind: "unresolved", provider: "kakao", url: raw };
  if (/^(maps\.)?google\.[a-z.]+$/.test(host) && (host.startsWith("maps.") || url.pathname.startsWith("/maps"))) return google(url);
  if (host.endsWith("map.kakao.com") || host === "kakaomap.com") return kakao(url);
  return null;
}
