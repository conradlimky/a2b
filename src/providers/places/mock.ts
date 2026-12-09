import { buildSeeds } from "@/seed";
import { haversineKm, type Bounds, type LatLng } from "@/lib/geo";
import type { ItemKind } from "@/domain/types";
import type { PlaceDetails, PlaceSuggestion, PlacesProvider } from "./types";

/**
 * Offline gazetteer: every located place in the seed trips plus a few extras, searched by
 * token match and ranked by closeness to the bias point. No network, no key.
 */
const EXTRAS: [string, number, number, ItemKind, string][] = [
  ["Gyeongbokgung Palace", 37.5796, 126.977, "sight", "Jongno-gu, Seoul"],
  ["Changdeokgung Palace", 37.5794, 126.991, "sight", "Jongno-gu, Seoul"],
  ["Lotte World Tower", 37.5126, 127.1025, "sight", "Songpa-gu, Seoul"],
  ["Starfield COEX Mall", 37.5125, 127.0588, "shop", "Gangnam-gu, Seoul"],
  ["Ikseon-dong Hanok Street", 37.5745, 126.9897, "sight", "Jongno-gu, Seoul"],
  ["Mangwon Market", 37.5559, 126.9064, "food", "Mapo-gu, Seoul"],
  ["Fushimi Inari Taisha", 34.9671, 135.7727, "sight", "Fushimi Ward, Kyoto"],
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

function buildGazetteer(): PlaceDetails[] {
  const seen = new Map<string, PlaceDetails>();
  const add = (name: string, lat: number, lng: number, kind: ItemKind, address: string) => {
    const id = `mock:${slug(name)}`;
    if (seen.has(id)) return;
    seen.set(id, {
      provider: "mock",
      providerPlaceId: id,
      name,
      nameLocal: null,
      location: { lat, lng },
      address,
      kind,
      types: [kind],
      openingHours: null,
      rating: null,
      ratingCount: null,
      priceLevel: null,
      phone: null,
      website: null,
      photoRefs: [],
      mapsUrl: null,
    });
  };
  for (const b of buildSeeds())
    for (const i of b.items)
      if (i.type === "place" && i.lat != null && i.lng != null) add(i.name, i.lat, i.lng, i.kind, i.address || b.trip.destinationLabel);
  for (const [n, lat, lng, kind, addr] of EXTRAS) add(n, lat, lng, kind, addr);
  return [...seen.values()];
}

let GAZ: PlaceDetails[] | null = null;
const gazetteer = () => (GAZ ??= buildGazetteer());

function score(p: PlaceDetails, q: string, bias: LatLng | null | undefined): number {
  const name = norm(p.name);
  const tokens = norm(q).split(/\s+/).filter(Boolean);
  if (!tokens.length || !tokens.every((t) => name.includes(t) || norm(p.address).includes(t))) return -1;
  let s = name.startsWith(tokens[0]) ? 3 : 1;
  s += tokens.filter((t) => name.includes(t)).length;
  if (bias) s -= Math.min(2, haversineKm(bias, p.location) / 500);
  return s;
}

export const mockPlaces: PlacesProvider = {
  id: "mock",
  async autocomplete({ query, bias, limit = 6 }): Promise<PlaceSuggestion[]> {
    return gazetteer()
      .map((p) => ({ p, s: score(p, query, bias) }))
      .filter((x) => x.s >= 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, limit)
      .map(({ p }) => ({ providerPlaceId: p.providerPlaceId, name: p.name, secondary: p.address, location: p.location }));
  },
  async details(id) {
    return gazetteer().find((p) => p.providerPlaceId === id) ?? null;
  },
  photoUrl() {
    return null;
  },
  async nearby(kind, area: Bounds, limit = 20) {
    return gazetteer()
      .filter((p) => p.kind === kind)
      .filter((p) => p.location.lat >= area.south && p.location.lat <= area.north && p.location.lng >= area.west && p.location.lng <= area.east)
      .slice(0, limit);
  },
  async resolveText(text, near) {
    const [first] = await this.autocomplete({ query: text, bias: near, sessionToken: "resolve", limit: 1 });
    return first ? this.details(first.providerPlaceId) : null;
  },
};
