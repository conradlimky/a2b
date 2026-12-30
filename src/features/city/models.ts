/** Which toy building stands for a place, from its name first and its kind second. Pure. */
import type { Landmark } from "@/city-packs/types";
import type { ItemKind } from "@/domain/types";

export type CityModel =
  | "palace" | "hanok" | "tower" | "skyscraper" | "torii" | "latticeTower" | "wheel" | "campus" | "slope" | "cafe" | "eatery" | "shop" | "club" | "hall"
  | "hotel" | "airport" | "station" | "museum" | "bath" | "temple" | "arena" | "beach" | "park" | "mountain" | "hill" | "bridge" | "spot" | "market";
/** a toy building everyone shares, or one city's own landmark: "tokyo/skytree" is part `skytree` of public/models/cities/tokyo.glb (D129) */
export type PlotModel = CityModel | `${string}/${string}`;

const BY_NAME: [RegExp, CityModel][] = [
  [/airport|terminal \d|공항/i, "airport"],
  [/namsan tower|seoul tower|sky ?tower/i, "tower"],
  [/tokyo tower|eiffel|radio tower/i, "latticeTower"],
  [/lotte world tower|seoul sky|skytree|skyscraper|observation deck|shibuya sky/i, "skyscraper"],
  [/christmas market|night market|\bmarket\b|sijang|시장|ichiba/i, "market"],
  [/\bski\b|snowboard|snow park|resort, \d+ h|konjiam|vivaldi|yongpyong|niseko/i, "slope"],
  [/everland|lotte world\b(?! mall| tower)|disney|universal studios|theme park|amusement|ferris/i, "wheel"],
  [/universit|campus|\bclass\b|school|college/i, "campus"],
  [/palace|gung\b|castle|궁/i, "palace"],
  [/hanok|old town|folk village|insadong|ikseon/i, "hanok"],
  [/shrine|jingu|jinja|inari|taisha|torii/i, "torii"],
  [/temple|pagoda|[\p{L}\p{M}]-ji(?!\p{L})|-dera(?!\p{L})|sens[oō]|jogyesa|bongeunsa|wat /iu, "temple"],
  [/museum|gallery|\bart\b|design plaza/i, "museum"],
  [/jjimjilbang|\bspa\b|sauna|onsen|bathhouse/i, "bath"],
  [/stadium|arena|\bdome\b|concert/i, "arena"],
  [/beach|seaside|해수욕장/i, "beach"],
  [/\bstation\b|bus terminal|metro|subway/i, "station"],
  [/mountain|\bpeak\b|\bridge\b|summit|trail|bukhansan|seoraksan|bawi|hike|\bmt\.? /i, "mountain"],
  [/bridge/i, "bridge"],
  [/park|garden|forest|\blake\b|river/i, "park"],
];
const BY_KIND: Record<ItemKind, CityModel> = {
  food: "eatery", cafe: "cafe", sight: "hall", outdoor: "park", activity: "hall", event: "market", shop: "shop", night: "club", lodging: "hotel", transit: "station", other: "spot",
};
/** a restaurant next to a station isn't a station: these kinds always look like themselves */
const SURE: ItemKind[] = ["food", "cafe", "shop", "night", "lodging"];

export function modelFor(name: string, kind: ItemKind): CityModel {
  // what comes after a comma or "near" says where it is, not what it is
  const head = name.split(/,| near | at /i)[0];
  const hit = BY_NAME.find(([re]) => re.test(head))?.[1];
  if (SURE.includes(kind)) return hit === "market" || (kind === "shop" && hit === "hanok") ? hit : BY_KIND[kind];
  return hit ?? BY_NAME.find(([re]) => kind !== "other" && re.test(name))?.[1] ?? BY_KIND[kind];
}

/** half the ground a model needs, in city units */
const WIDE: Partial<Record<CityModel, number>> = { airport: 2, mountain: 2.2, hill: 2.2, slope: 2, tower: 2, wheel: 1.6, palace: 1.6, market: 1.5, arena: 1.5, station: 1.4, bridge: 1.8 };
export const roomFor = (m: PlotModel) => WIDE[m as CityModel] ?? 1.15;

const tests = new Map<string, { part: RegExp; whole: RegExp } | null>();
function testFor(match: string) {
  let t = tests.get(match);
  if (t === undefined) {
    try {
      t = { part: new RegExp(match, "iu"), whole: new RegExp(`^(?:${match})$`, "iu") };
    } catch {
      t = null;
    }
    tests.set(match, t);
  }
  return t;
}

/** The city's landmark a stop is, if it is one: the first whose `match` fits what the stop is called. */
export function landmarkFor(name: string, kind: ItemKind, landmarks: Landmark[]): Landmark | null {
  if (kind === "food" || kind === "cafe" || kind === "night") return null;
  const head = name.split(/,| near | at /i)[0].trim();
  // "Tokyo Tower Station" or a hotel called "Hilton Tokyo Tower" isn't the tower itself
  const whole = kind === "shop" || kind === "lodging" || kind === "transit";
  return landmarks.find((l) => testFor(l.match)?.[whole ? "whole" : "part"].test(head)) ?? null;
}

/** Cherry trees: in the months the city's pack names; where no pack says, March and April in Korea and Japan. */
export const inBlossom = (month: number | null, months: number[] | undefined, country: string | null) =>
  month != null && (months?.length ? months : country === "KR" || country === "JP" ? [3, 4] : []).includes(month);
