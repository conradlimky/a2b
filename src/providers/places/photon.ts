/**
 * Places worldwide from Photon (komoot's free, keyless search over OpenStreetMap). The built-in
 * places near the trip come first; without a connection they are all there is.
 */
import type { ItemKind } from "@/domain/types";
import { haversineKm, type LatLng } from "@/lib/geo";
import { mockPlaces } from "./mock";
import type { PlaceDetails, PlaceSuggestion, PlacesProvider } from "./types";

/** how far from the trip a built-in place, or a name looked up without asking, may be */
const NEAR_KM = 100;
const REACH_KM = 500;

interface Feature {
  geometry: { coordinates: [number, number] };
  properties: Partial<Record<"name" | "osm_type" | "osm_key" | "osm_value" | "type" | "housenumber" | "street" | "district" | "city" | "state" | "country", string>> & { osm_id: number };
}

const KINDS: Record<string, Partial<Record<string, ItemKind>> & { "*"?: ItemKind }> = {
  tourism: { hotel: "lodging", hostel: "lodging", guest_house: "lodging", motel: "lodging", apartment: "lodging", chalet: "lodging", camp_site: "lodging", theme_park: "activity", zoo: "activity", aquarium: "activity", "*": "sight" },
  amenity: { restaurant: "food", fast_food: "food", food_court: "food", marketplace: "food", ice_cream: "food", cafe: "cafe", bar: "night", pub: "night", nightclub: "night", theatre: "event", cinema: "event", place_of_worship: "sight", bus_station: "transit", ferry_terminal: "transit" },
  shop: { bakery: "cafe", pastry: "cafe", coffee: "cafe", "*": "shop" },
  leisure: { park: "outdoor", garden: "outdoor", nature_reserve: "outdoor", "*": "activity" },
  natural: { "*": "outdoor" },
  historic: { "*": "sight" },
  railway: { "*": "transit" },
  aeroway: { "*": "transit" },
  public_transport: { "*": "transit" },
};
export const osmKind = (key = "", value = ""): ItemKind => KINDS[key]?.[value] ?? KINDS[key]?.["*"] ?? "other";

/** what a search found, so a picked suggestion has its details (Photon has no lookup by id) */
const found = new Map<string, PlaceDetails>();

function toDetails(f: Feature): PlaceDetails | null {
  const p = f.properties;
  if (!p.name) return null;
  const [lng, lat] = f.geometry.coordinates;
  const address = [[p.housenumber, p.street].filter(Boolean).join(" "), p.district, p.city ?? p.state, p.country].filter((x, k, l) => x && x !== p.name && l.indexOf(x) === k).join(", ");
  return {
    provider: "osm", providerPlaceId: `osm:${p.osm_type}${p.osm_id}`, name: p.name, nameLocal: null, location: { lat, lng }, address,
    kind: osmKind(p.osm_key, p.osm_value), types: [p.osm_value ?? ""].filter(Boolean), openingHours: null, rating: null, ratingCount: null,
    priceLevel: null, phone: null, website: null, photoRefs: [], mapsUrl: null,
  };
}

async function search(query: string, near: LatLng | null | undefined): Promise<PlaceDetails[]> {
  const u = new URL("https://photon.komoot.io/api/");
  u.search = new URLSearchParams({ q: query, limit: "12", lang: "en", ...(near && { lat: near.lat.toFixed(2), lon: near.lng.toFixed(2) }) }).toString();
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return [];
    const { features } = (await r.json()) as { features: Feature[] };
    // a street of that name is rarely what someone means: those go last
    const street = (f: Feature) => Number(f.properties.osm_key === "highway");
    return features.sort((a, b) => street(a) - street(b)).flatMap((f) => toDetails(f) ?? []);
  } catch {
    return [];
  }
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");
const same = (a: PlaceSuggestion, b: PlaceSuggestion) => {
  const [x, y] = [norm(a.name), norm(b.name)];
  const km = haversineKm(a.location, b.location);
  return a.providerPlaceId === b.providerPlaceId || (x === y && km < 1) || (km < 0.15 && (x.includes(y) || y.includes(x)));
};

async function builtIn(query: string, near: LatLng | null | undefined): Promise<PlaceSuggestion[]> {
  const all = await mockPlaces.autocomplete({ query, bias: near, sessionToken: "", limit: 6 });
  return near ? all.filter((s) => haversineKm(near, s.location) <= NEAR_KM) : all;
}

/** names looked up without someone typing (imports, the assistant) go one at a time */
let queue: Promise<unknown> = Promise.resolve();

export const photonPlaces: PlacesProvider = {
  id: "photon",
  async autocomplete({ query, bias, limit = 6 }) {
    const [near, world] = await Promise.all([builtIn(query, bias), search(query, bias)]);
    const out = near.slice(0, 3);
    for (const d of world) {
      const s = { providerPlaceId: d.providerPlaceId, name: d.name, secondary: d.address, location: d.location };
      if (out.some((o) => same(o, s))) continue;
      out.push(s);
      found.set(d.providerPlaceId, d);
    }
    // no connection: everything built in that matches
    return (world.length ? out : near).slice(0, limit);
  },
  async details(id) {
    return found.get(id.startsWith("osm:") ? id : `osm:${id}`) ?? mockPlaces.details(id);
  },
  photoUrl: () => null,
  nearby: (kind, area, limit) => mockPlaces.nearby(kind, area, limit),
  resolveText(text, near) {
    const run = queue.then(async () => {
      const [known] = await builtIn(text, near);
      if (known) return mockPlaces.details(known.providerPlaceId);
      return (await search(text, near)).find((d) => !near || haversineKm(near, d.location) <= REACH_KM) ?? null;
    });
    queue = run.catch(() => null);
    return run;
  },
};
