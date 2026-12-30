/**
 * Places worldwide from Photon (komoot's free, keyless search over OpenStreetMap). The built-in
 * places near the trip come first; without a connection they are all there is.
 */
import type { ItemKind } from "@/domain/types";
import { haversineKm, type Bounds, type LatLng } from "@/lib/geo";
import { gentleSource, type GentleSource } from "../gentle";
import { mockPlaces } from "./mock";
import type { AutocompleteRequest, PlaceDetails, PlaceSuggestion, PlacesProvider } from "./types";

/** how far from the trip a built-in place, or a name looked up without asking, may be */
const NEAR_KM = 100;
/** "nearby" is about one part of a town: a whole trip's area gets the built-in places only */
const AROUND_KM = 3;
const REACH_KM = 500;

interface Feature {
  geometry: { coordinates: [number, number] };
  properties: Partial<Record<"name" | "osm_type" | "osm_key" | "osm_value" | "type" | "housenumber" | "street" | "district" | "city" | "state" | "country" | "countrycode", string>> & { osm_id: number };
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

/** typing asks again and again, so it waits less than lookups nobody is watching, and a lost request doesn't hold up the next */
const typed = gentleSource({ gapMs: 400, restMs: 10_000, lostMs: 0 });
const quiet = gentleSource({ keep: "a2b-places" });

/** null = no answer (offline, refused): not the same as nothing found */
async function ask(source: GentleSource, path: "api" | "reverse", query: string[][]): Promise<Feature[] | null> {
  const a = await source.ask<{ features?: Feature[] }>(`https://photon.komoot.io/${path}?${new URLSearchParams([...query, ["lang", "en"]])}`);
  return a ? (a.features ?? []) : null;
}

type Within = AutocompleteRequest["within"];
/** Tokyo and Seoul are cities without a state */
const areaOf = (f: Feature) => f.properties.state ?? f.properties.city ?? null;

async function search(query: string, near: LatLng | null | undefined, source = typed, within?: Within): Promise<PlaceDetails[] | null> {
  // Photon can keep to a country; a part of one is picked out of a longer answer
  const { countryCode, area } = within ?? {};
  const all = await ask(source, "api", [["q", query], ["limit", area ? "50" : "12"], ...(countryCode ? [["countrycode", countryCode]] : []), ...(near ? [["lat", near.lat.toFixed(2)], ["lon", near.lng.toFixed(2)]] : [])]);
  if (!all) return null;
  const features = area ? all.filter((f) => f.properties.state === area || f.properties.city === area) : all;
  // a street, bus stop or signboard of that name is rarely what someone means: those go last
  const street = (f: Feature) => Number(["highway", "information", "junction"].includes(f.properties.osm_key ?? ""));
  return [...features].sort((a, b) => street(a) - street(b)).flatMap((f) => toDetails(f) ?? []);
}

/** what's worth going to, in two questions: eating places are so many they'd crowd out the rest */
const WORTH = [
  ["tourism:museum", "tourism:gallery", "tourism:attraction", "tourism:viewpoint", "leisure:park", "leisure:garden"],
  ["amenity:restaurant", "amenity:marketplace", "amenity:cafe", "shop:bakery"],
];
const ASKED: Partial<Record<ItemKind, number>> = { sight: 0, outdoor: 0, food: 1, cafe: 1 };

/** the nearest places of a kind to the middle of an area */
async function around(kind: ItemKind, area: Bounds): Promise<PlaceDetails[]> {
  const middle = { lat: (area.north + area.south) / 2, lng: (area.east + area.west) / 2 };
  const km = haversineKm(middle, { lat: area.north, lng: area.east });
  const k = ASKED[kind];
  if (k == null || km > AROUND_KM) return [];
  const query = [["lat", middle.lat.toFixed(3)], ["lon", middle.lng.toFixed(3)], ["radius", km.toFixed(1)], ["limit", "24"]];
  const features = await ask(quiet, "reverse", [...query, ...WORTH[k].map((x) => ["osm_tag", x])]);
  return (features ?? []).flatMap((f) => toDetails(f) ?? []).filter((d) => d.kind === kind);
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");
const same = (a: PlaceSuggestion, b: PlaceSuggestion) => {
  const [x, y] = [norm(a.name), norm(b.name)];
  const km = haversineKm(a.location, b.location);
  return a.providerPlaceId === b.providerPlaceId || (x === y && km < 1) || (km < 0.15 && (x.includes(y) || y.includes(x)));
};

async function builtIn(query: string, near: LatLng | null | undefined, within?: Within): Promise<PlaceSuggestion[]> {
  const all = await mockPlaces.autocomplete({ query, bias: near, within, sessionToken: "", limit: 6 });
  return near ? all.filter((s) => haversineKm(near, s.location) <= NEAR_KM) : all;
}

/** 0 = the name itself, then names that start with it, names with every word in them, and the rest */
function rank(name: string, query: string): number {
  const [n, q] = [norm(name), norm(query)];
  if (n === q) return 0;
  if (n.startsWith(q)) return 1;
  return query.trim().split(/\s+/).every((w) => n.includes(norm(w))) ? 2 : 3;
}

/** names looked up without someone typing (imports, the assistant) go one at a time */
let queue: Promise<unknown> = Promise.resolve();

export const photonPlaces: PlacesProvider = {
  id: "photon",
  async region(at) {
    const near = (await ask(typed, "reverse", [["lat", at.lat.toFixed(2)], ["lon", at.lng.toFixed(2)], ["radius", "5"], ["limit", "9"]])) ?? [];
    const f = near.find((x) => x.properties.countrycode && x.properties.country);
    if (!f) return mockPlaces.region(at);
    const { countrycode, country } = f.properties;
    // one feature may be mislabelled: what most of them say
    const names = near.filter((x) => x.properties.countrycode === countrycode).map(areaOf);
    const votes = (n: string | null) => names.filter((x) => x === n).length;
    const area = names.reduce((a, b) => (votes(b) > votes(a) ? b : a));
    return { countryCode: countrycode!, country: country!, area: area === country ? null : area };
  },
  async autocomplete({ query, bias, within, limit = 6 }) {
    const [near, world] = await Promise.all([builtIn(query, bias, within), search(query, bias, typed, within)]);
    // a built-in place that only matches by its address isn't what was typed
    const out = near.filter((s) => rank(s.name, query) < 3).slice(0, 3);
    if (!world && !out.length) throw new Error("no answer from the place search");
    for (const d of world ?? []) {
      const s = { providerPlaceId: d.providerPlaceId, name: d.name, secondary: d.address, location: d.location };
      if (out.some((o) => same(o, s))) continue;
      out.push(s);
      found.set(d.providerPlaceId, d);
    }
    if (world && !world.length) return near.slice(0, limit);
    return out.sort((a, b) => rank(a.name, query) - rank(b.name, query)).slice(0, limit);
  },
  async details(id) {
    return found.get(id.startsWith("osm:") ? id : `osm:${id}`) ?? mockPlaces.details(id);
  },
  photoUrl: () => null,
  async nearby(kind, area, limit = 20) {
    const [known, world] = await Promise.all([mockPlaces.nearby(kind, area, limit), around(kind, area)]);
    const sug = (d: PlaceDetails) => ({ providerPlaceId: d.providerPlaceId, name: d.name, secondary: d.address, location: d.location });
    return [...known, ...world.filter((d) => !known.some((k) => same(sug(k), sug(d))))].slice(0, limit);
  },
  resolveText(text, near) {
    const run = queue.then(async () => {
      // as when typing: a built-in place that only matches by its address isn't the one meant
      const [known] = (await builtIn(text, near)).filter((s) => rank(s.name, text) < 3);
      if (known) return mockPlaces.details(known.providerPlaceId);
      return ((await search(text, near, quiet)) ?? []).find((d) => !near || haversineKm(near, d.location) <= REACH_KM) ?? null;
    });
    queue = run.catch(() => null);
    return run;
  },
};
