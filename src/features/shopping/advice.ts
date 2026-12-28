/** What the plan says about a thing to buy: the stop it's for, and shops that sell it near stops you make before then. Pure. */
import type { Item, TripBundle } from "@/domain/types";
import { haversineKm, type LatLng } from "@/lib/geo";
import type { Shop } from "@/providers/shopping";

const SKI = /\bski(s|ing)?\b|snowboard|konjiam|vivaldi|elysian|yongpyong|phoenix park|high1/i;
/** Korean mountains end in -san; so do towns, so these only count on outdoor stops */
const HIKE = /hik(e|ing)|trail|summit|\bpeak\b|ridge|\b(mt|mount)\b|san\b|dae\b/i;
const WATER = /beach|onsen|hot ?spring|\bspa\b|jjimjil|sauna|\bpool\b|water ?park/i;

/** a word in the thing's name → the stops it's for */
const NEEDS: { thing: RegExp; at: (name: string, i: Item) => boolean; hire?: boolean }[] = [
  { thing: /\b(skis?|skiing|snowboard|helmet|goggles)\b/i, at: (n) => SKI.test(n), hire: true },
  { thing: /\b(thermal|base ?layer|heattech|shell\b|waterproof|gloves|beanie|neck ?warmer|balaclava|hand ?warmers?|hot ?packs?)/i, at: (n, i) => SKI.test(n) || (i.kind === "outdoor" && HIKE.test(n)) },
  { thing: /\b(hiking|crampon|aijen|aizen|spikes|trekking|walking pole|head ?lamp|gaiters)/i, at: (n, i) => i.kind === "outdoor" && HIKE.test(n) },
  { thing: /\b(swim|bikini|trunks)/i, at: (n) => WATER.test(n) },
];

export interface Stop extends LatLng { name: string; day: number }
export interface Need {
  stop: string;
  /** the first day it's for, from 1 */
  day: number;
  /** how many days of the trip it's for */
  days: number;
  /** usually hired there by the day */
  hire: boolean;
}

/** stops on each day's main plan, in day order */
function stops(b: TripBundle): (Item & { day: number })[] {
  const dayOf = new Map(b.plans.filter((p) => p.isPrimary).map((p) => [p.id, (b.days.find((d) => d.id === p.dayId)?.dayIndex ?? 0) + 1]));
  return b.items.flatMap((i) => (dayOf.has(i.dayPlanId) ? [{ ...i, day: dayOf.get(i.dayPlanId)! }] : [])).sort((x, y) => x.day - y.day);
}

/** the first stop from `from` on that calls for it; `from` = today while travelling, else day 1 */
export function neededFor(b: TripBundle, text: string, from: number): Need | null {
  const why = NEEDS.filter((n) => n.thing.test(text));
  const at = stops(b).filter((i) => i.type !== "note" && i.day >= from && why.some((n) => n.at(i.name, i)));
  if (!at.length) return null;
  return { stop: at[0].name, day: at[0].day, days: new Set(at.map((i) => i.day)).size, hire: why.some((n) => n.hire && n.at(at[0].name, at[0])) };
}

export interface NearStop extends LatLng { shop: Shop; km: number; stop: Stop }
/** farther than this from a stop isn't on the way */
const FAR_KM = 1.5;

/** for each shop, its branch closest to one of these stops */
function closest(shops: Shop[], branches: (shop: string) => LatLng[], going: Stop[]): NearStop[] {
  return shops
    .flatMap((shop) => {
      let best: NearStop | null = null;
      for (const at of branches(shop.name))
        for (const stop of going) {
          const km = haversineKm(at, stop);
          // of two equally close, the earlier day
          if (km <= FAR_KM && (!best || km < best.km - 0.05)) best = { shop, ...at, km, stop };
        }
      return best ? [best] : [];
    })
    .sort((x, y) => x.km - y.km);
}

/** for each shop that sells it, its branch closest to somewhere you're going anyway, from `from` to `until` */
export function onTheWay(b: TripBundle, shops: Shop[], branches: (shop: string) => LatLng[], from: number, until: number, most = 3): NearStop[] {
  const going = stops(b).flatMap((i) => (i.type !== "note" && i.lat != null && i.lng != null && i.day >= from && i.day <= until ? [{ name: i.name, lat: i.lat, lng: i.lng, day: i.day }] : []));
  return closest(shops, branches, going).slice(0, most);
}

/** One trip to the shops: as few of them as will do, near these stops, each with the things to get there; a thing with a shop picked for it (one of these stops, or a chain) is only bought there. */
export function shopRun<T extends { shop?: string | null }>(things: { item: T; shops: Shop[] }[], branches: (shop: string) => LatLng[], going: Stop[], most = 3): (NearStop & { items: T[] })[] {
  let left = things.map(({ item, shops }) => {
    const there = going.find((s) => s.name === item.shop);
    if (there) return { item, at: [{ shop: { name: there.name }, lat: there.lat, lng: there.lng, km: 0, stop: there }] };
    return { item, at: closest(item.shop ? shops.filter((s) => s.name === item.shop) : shops, branches, going) };
  });
  const out: (NearStop & { items: T[] })[] = [];
  while (out.length < most) {
    const by = new Map<string, NearStop & { items: T[] }>();
    for (const x of left) for (const n of x.at) by.set(n.shop.name, { ...n, items: [...(by.get(n.shop.name)?.items ?? []), x.item] });
    const best = [...by.values()].sort((x, y) => y.items.length - x.items.length || x.km - y.km)[0];
    if (!best) break;
    out.push(best);
    left = left.filter((x) => !best.items.includes(x.item));
  }
  return out;
}
