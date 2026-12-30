import { packOfRef, packPlace, packPlacesNear } from "@/city-packs/places";
import { nameKey } from "@/domain/trip-log";
import { buildSeeds } from "@/seed";
import { CITIES, type City } from "@/lib/cities";
import { haversineKm, type Bounds, type LatLng } from "@/lib/geo";
import type { ItemKind } from "@/domain/types";
import type { AutocompleteRequest, PlaceDetails, PlaceSuggestion, PlacesProvider } from "./types";

/**
 * Offline gazetteer: the places of the city packs nearby (D126), every located place in the seed
 * trips and a few extras, searched by token match and ranked by closeness to the bias point.
 * No network, no key.
 */
const EXTRAS: [string, number, number, ItemKind, string][] = [
  ["Gyeongbokgung Palace", 37.5796, 126.977, "sight", "Jongno-gu, Seoul"],
  ["Changdeokgung Palace", 37.5794, 126.991, "sight", "Jongno-gu, Seoul"],
  ["Lotte World Tower", 37.5126, 127.1025, "sight", "Songpa-gu, Seoul"],
  ["Starfield COEX Mall", 37.5125, 127.0588, "shop", "Gangnam-gu, Seoul"],
  ["Ikseon-dong Hanok Street", 37.5745, 126.9897, "sight", "Jongno-gu, Seoul"],
  ["Mangwon Market", 37.5559, 126.9064, "food", "Mapo-gu, Seoul"],
  ["Fushimi Inari Taisha", 34.9671, 135.7727, "sight", "Fushimi Ward, Kyoto"],
  ["Cafe Onion Seongsu", 37.5447, 127.0583, "cafe", "8 Achasan-ro 9-gil, Seongdong-gu, Seoul"],
  ["Cafe Onion Anguk", 37.5779, 126.9866, "cafe", "5 Gyedong-gil, Jongno-gu, Seoul"],
  ["Haeundae Beach", 35.1587, 129.1604, "outdoor", "Haeundae-gu, Busan"],
  ["Gamcheon Culture Village", 35.0975, 129.0106, "sight", "Saha-gu, Busan"],
  ["Jagalchi Fish Market", 35.0966, 129.0306, "food", "Jung-gu, Busan"],
  ["Haedong Yonggungsa Temple", 35.1884, 129.2233, "sight", "Gijang-gun, Busan"],
];

/**
 * Places the mock assistant suggests ("indoor" ones for rainy-day plans). They are in the
 * gazetteer too, so suggestions resolve like any search.
 */
export const SUGGESTIONS: { name: string; lat: number; lng: number; kind: ItemKind; address: string; indoor: boolean }[] = [
  { name: "Seochon Village", lat: 37.58, lng: 126.9695, kind: "sight", address: "Jongno-gu, Seoul", indoor: false },
  { name: "Cheonggyecheon Stream", lat: 37.5692, lng: 126.9787, kind: "outdoor", address: "Jung-gu, Seoul", indoor: false },
  { name: "Gwangjang Market", lat: 37.57, lng: 126.9996, kind: "food", address: "Jongno-gu, Seoul", indoor: true },
  { name: "N Seoul Tower", lat: 37.5512, lng: 126.9882, kind: "sight", address: "Yongsan-gu, Seoul", indoor: false },
  { name: "Seoul Forest", lat: 37.5444, lng: 127.0374, kind: "outdoor", address: "Seongdong-gu, Seoul", indoor: false },
  { name: "National Museum of Korea", lat: 37.524, lng: 126.9803, kind: "sight", address: "Yongsan-gu, Seoul", indoor: true },
  { name: "Leeum Museum of Art", lat: 37.5384, lng: 126.999, kind: "sight", address: "Yongsan-gu, Seoul", indoor: true },
  { name: "Dongdaemun Design Plaza", lat: 37.5665, lng: 127.0092, kind: "sight", address: "Jung-gu, Seoul", indoor: true },
  { name: "Seoul Museum of History", lat: 37.5704, lng: 126.9702, kind: "sight", address: "Jongno-gu, Seoul", indoor: true },
  { name: "Nishiki Market", lat: 35.005, lng: 135.7649, kind: "food", address: "Nakagyo Ward, Kyoto", indoor: true },
  { name: "Kyoto National Museum", lat: 34.99, lng: 135.7732, kind: "sight", address: "Higashiyama Ward, Kyoto", indoor: true },
  { name: "Kyoto Railway Museum", lat: 34.9873, lng: 135.7426, kind: "sight", address: "Shimogyo Ward, Kyoto", indoor: true },
  { name: "Tokyo National Museum", lat: 35.7188, lng: 139.7765, kind: "sight", address: "Taito City, Tokyo", indoor: true },
  { name: "Ueno Park", lat: 35.7148, lng: 139.7734, kind: "outdoor", address: "Taito City, Tokyo", indoor: false },
];

/** A little extra detail for a few places, so the details drawer has something to show offline. */
const DAILY = (open: number, close: number) => [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: open * 60, close: close * 60 }));
const EXTRA_DETAIL: Record<string, Partial<PlaceDetails>> = {
  "Cafe Onion Seongsu": { openingHours: { timezone: "Asia/Seoul", periods: DAILY(8, 22) }, rating: 4.4, ratingCount: 9800, priceLevel: 2, website: "https://www.instagram.com/cafe.onion/" },
  "Gyeongbokgung Palace": { openingHours: { timezone: "Asia/Seoul", periods: [0, 1, 3, 4, 5, 6].map((day) => ({ day, open: 540, close: 1080 })) }, rating: 4.6, ratingCount: 41000 },
  "Jagalchi Fish Market": { openingHours: { timezone: "Asia/Seoul", periods: DAILY(5, 22) }, rating: 4.1, ratingCount: 12000 },
};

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
      ...EXTRA_DETAIL[name],
    });
  };
  for (const b of buildSeeds())
    for (const i of b.items)
      if (i.type === "place" && i.lat != null && i.lng != null) add(i.name, i.lat, i.lng, i.kind, i.address || b.trip.destinationLabel);
  for (const [n, lat, lng, kind, addr] of EXTRAS) add(n, lat, lng, kind, addr);
  for (const s of SUGGESTIONS) add(s.name, s.lat, s.lng, s.kind, s.address);
  return [...seen.values()];
}

let GAZ: PlaceDetails[] | null = null;
const gazetteer = () => (GAZ ??= buildGazetteer());

/** The packs' places around a point, then the old built-in ones they don't already name. */
async function known(near: LatLng | null | undefined): Promise<PlaceDetails[]> {
  const pack = near ? await packPlacesNear(near) : [];
  // "Gyeongbokgung Palace" is the pack's "Gyeongbokgung"
  const taken = (g: PlaceDetails) =>
    pack.some((p) => {
      const [a, b] = [nameKey(p.name), nameKey(g.name)];
      return a === b || (haversineKm(p.location, g.location) < 0.15 && (a.includes(b) || b.includes(a)));
    });
  return [...pack, ...gazetteer().filter((g) => !taken(g))];
}

function score(p: PlaceDetails, q: string, bias: LatLng | null | undefined, nameOnly = false): number {
  const name = norm(p.name);
  const tokens = norm(q).split(/\s+/).filter(Boolean);
  if (!tokens.length || !tokens.every((t) => name.includes(t) || (!nameOnly && norm(p.address).includes(t)))) return -1;
  let s = name.startsWith(tokens[0]) ? 3 : 1;
  s += tokens.filter((t) => name.includes(t)).length;
  if (bias) s -= Math.min(2, haversineKm(bias, p.location) / 500);
  return s;
}

/** the nearest city we know, for want of borders */
function cityNear(p: LatLng): City | null {
  const [best] = CITIES.map((c) => ({ c, km: haversineKm(p, c) })).sort((a, b) => a.km - b.km);
  return best.km < 300 ? best.c : null;
}
const inside = (p: PlaceDetails, within: AutocompleteRequest["within"]) => {
  if (!within) return true;
  // a pack says where it is, in the map's own words: "New South Wales" holds Sydney
  const pack = p.provider === "pack" ? packOfRef(p.providerPlaceId) : null;
  if (pack) return pack.countryCode === within.countryCode && (!within.area || pack.areas.includes(within.area) || within.area.startsWith(pack.name));
  const c = cityNear(p.location);
  // "Kyoto Prefecture" holds Kyoto
  return c?.countryCode === within.countryCode && (!within.area || within.area.startsWith(c.name));
};

async function find({ query, bias, within, limit = 6 }: Omit<AutocompleteRequest, "sessionToken">, nameOnly = false): Promise<PlaceSuggestion[]> {
  return (await known(bias))
    .filter((p) => inside(p, within))
    .map((p) => ({ p, s: score(p, query, bias, nameOnly) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map(({ p }) => ({ providerPlaceId: p.providerPlaceId, name: p.name, secondary: p.address, location: p.location }));
}

export const mockPlaces: PlacesProvider = {
  id: "mock",
  async region(at) {
    const c = cityNear(at);
    return c && { countryCode: c.countryCode, country: c.country, area: c.name === c.country ? null : c.name };
  },
  autocomplete: (req) => find(req),
  async details(id) {
    if (id.startsWith("pack:")) return packPlace(id);
    // saved trips hold "mock:" ids, also for places a pack has since taken over
    const full = id.startsWith("mock:") ? id : `mock:${id}`;
    return gazetteer().find((p) => p.providerPlaceId === full) ?? null;
  },
  photoUrl() {
    return null;
  },
  /** the nearest of a kind to the middle of an area */
  async nearby(kind, area: Bounds, limit = 20) {
    const middle = { lat: (area.north + area.south) / 2, lng: (area.east + area.west) / 2 };
    return (await known(middle))
      .filter((p) => p.kind === kind)
      .filter((p) => p.location.lat >= area.south && p.location.lat <= area.north && p.location.lng >= area.west && p.location.lng <= area.east)
      .map((p) => ({ p, km: haversineKm(middle, p.location) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, limit)
      .map(({ p }) => p);
  },
  async resolveText(text, near) {
    // a place that only has the words in its address isn't the one meant
    const [first] = await find({ query: text, bias: near, limit: 1 }, true);
    return first ? this.details(first.providerPlaceId) : null;
  },
};
