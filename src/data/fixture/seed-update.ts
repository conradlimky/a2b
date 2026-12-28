/** Brings a saved demo state in step with the Seoul trip this build carries. Pure. */
import { bySortKey, keysBetween } from "@/lib/order";
import { buildSeeds, seoulSince, SEOUL_TRIP_ID, SEOUL_VERSION } from "@/seed";
import type { ChecklistItem, TripBundle } from "@/domain/types";
import type { FixtureState } from "./store";

export { SEOUL_VERSION };

/** nobody has changed it: lists and the journal aren't in the activity log */
const untouched = (s: FixtureState, b: TripBundle) =>
  !s.activity?.[b.trip.id]?.length && !s.journals?.[b.trip.id] && !b.checklists.some((c) => c.items.some((i) => i.done || i.slot || i.qty || i.shop || i.link));

/** a product link found later reaches a thing that never had one (null = somebody took it off) */
const linked = (seeds: ChecklistItem[]) => (i: ChecklistItem) => {
  const link = i.link === undefined && seeds.find((x) => x.id === i.id)?.link;
  return link ? { ...i, link } : i;
};

export function seedUpdate(s: FixtureState, seeds = buildSeeds(), version = SEOUL_VERSION, since = seoulSince): FixtureState {
  const seed = seeds.find((b) => b.trip.id === SEOUL_TRIP_ID);
  // a build without the trip drops an untouched copy; one somebody has changed is theirs
  if (!seed) return { ...s, trips: s.trips.filter((b) => b.trip.id !== SEOUL_TRIP_ID || !untouched(s, b)) };
  const had = s.seoulVersion ?? 0;
  if (had >= version) return s;
  // what this browser was given before and no longer has was deleted: it stays gone
  const isNew = (x: { id: string }) => since(x.id) > had;
  const trips = s.trips.map((b) => {
    if (b.trip.id !== SEOUL_TRIP_ID) return b;
    if (!had && untouched(s, b)) return seed;
    const checklists = b.checklists.map((c) => {
      const theirs = seed.checklists.find((x) => x.id === c.id)?.items ?? [];
      const fresh = theirs.filter((i) => isNew(i) && !c.items.some((h) => h.id === i.id));
      const keys = keysBetween(bySortKey(c.items).at(-1)?.sortKey ?? null, null, fresh.length);
      return { ...c, items: [...c.items.map(linked(theirs)), ...fresh.map((i, k) => ({ ...i, sortKey: keys[k] }))] };
    });
    const lists = seed.checklists.filter((x) => isNew(x) && !b.checklists.some((c) => c.id === x.id));
    const keys = keysBetween(bySortKey(b.checklists).at(-1)?.sortKey ?? null, null, lists.length);
    return { ...b, checklists: [...checklists, ...lists.map((c, k) => ({ ...c, sortKey: keys[k] }))] };
  });
  return { ...s, trips, seoulVersion: version };
}
