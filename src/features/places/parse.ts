/**
 * Turn what someone pasted into the place box into a location:
 * "37.5446, 127.0581", a Google, Kakao or Naver Maps link, or what a phone's map app shares
 * (the name, then a link). Pure; no network.
 * A link that says neither where nor what the place is (short links, bare place numbers, other
 * sites) is reported as `unresolved`.
 */
import type { LatLng } from "@/lib/geo";

type Provider = "google" | "kakao" | "naver";
export type ParsedInput =
  | { kind: "coords"; location: LatLng }
  | { kind: "link"; provider: Provider; name: string | null; location: LatLng | null; placeId: string | null }
  | { kind: "unresolved"; provider: Provider | null; url: string };

type Link = Extract<ParsedInput, { kind: "link" }>;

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

function google(url: URL): Link {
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

function kakao(url: URL): Link {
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

function naver(url: URL): Link {
  // map.naver.com/p/search/Name/place/12345 names it; /p/entry/place/12345 only has a number
  const parts = decode(url.pathname).split("/").filter(Boolean);
  const at = parts.indexOf("search");
  return { kind: "link", provider: "naver", name: (at >= 0 && parts[at + 1]) || null, location: null, placeId: null };
}

const LINK = /https?:\/\/\S+/i;

/** a link on its own may have a space in it ("…/link/map/어니언 성수,37.5,127"); one after a name ends at the first */
export const linkIn = (text: string): string | null => (/^\s*https?:\/\//i.test(text) && !/[\r\n]/.test(text.trim()) ? text.trim() : (LINK.exec(text)?.[0] ?? null));

/** A map app shares "[Map app]", the name, the address and a link on lines of their own: keep the name and the link. */
export function sharedText(text: string): string | null {
  const link = linkIn(text);
  const lines = text.split(/[\r\n]+/).map((l) => l.replace(LINK, "").replace(/^\s*\[[^\]]*\]/, "").trim()).filter(Boolean);
  return link && lines.length && /[\r\n]/.test(text.trim()) ? `${lines[0]} ${link}` : null;
}

export function parsePlaceInput(text: string): ParsedInput | null {
  const coords = parseCoords(text);
  if (coords) return { kind: "coords", location: coords };
  const raw = linkIn(text);
  if (!raw) return null;
  const written = text.slice(0, text.indexOf(raw)).replace(/^\s*\[[^\]]*\]/, "").trim() || null;
  const p = parseLink(raw);
  const provider = p?.provider ?? null;
  if (p?.kind === "link" && (p.location || p.name)) return { ...p, name: p.name ?? written };
  // the link doesn't help, the name written with it does
  return written && provider ? { kind: "link", provider, name: written, location: null, placeId: null } : { kind: "unresolved", provider, url: raw };
}

function parseLink(raw: string): Exclude<ParsedInput, { kind: "coords" }> | null {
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
  if (host === "naver.me") return { kind: "unresolved", provider: "naver", url: raw };
  if (host.endsWith("map.naver.com") || host.endsWith("place.naver.com")) return naver(url);
  if (host.endsWith("map.kakao.com") || host === "kakaomap.com") return kakao(url);
  return null;
}
