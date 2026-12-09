/**
 * Pure trip operations: build a new trip, and compute what changes when its dates change.
 * Both data sources apply the result (fixture in memory; Supabase in one RPC transaction).
 */
import type { City } from "@/lib/cities";
import { bySortKey, initialKeys, keyBetween, keysBetween } from "@/lib/order";
import { addDays, daysBetween } from "@/lib/time";
import type { Day, DayPlan, Item, List, Member, Role, Trip, TripBundle } from "./types";

export const MAX_DAYS = 120;
export const DEFAULT_LIST_TITLE = "Places to visit";

/** A destination: a known city, or free text with no coordinates. */
export type Destination = Pick<City, "name"> & Partial<Omit<City, "name">>;

export interface NewTripInput {
  title?: string;
  destinations: Destination[];
  /** dated trips set both; undated trips give numDays */
  startDate: string | null;
  endDate: string | null;
  numDays: number;
  homeCurrency: string | null;
  owner: { userId: string; displayName: string };
  invites: { email: string; role: Exclude<Role, "owner"> }[];
}

export type NewId = () => string;

export const tripLength = (start: string | null, end: string | null, numDays: number) =>
  start && end ? daysBetween(start, end) + 1 : numDays;

export function defaultTitle(destinations: Destination[], days: number): string {
  const names = destinations.map((d) => d.name.trim()).filter(Boolean);
  if (!names.length) return days === 1 ? "A day trip" : `${days} days away`;
  const where = names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${days} ${days === 1 ? "day" : "days"} in ${where}`;
}

function makeDay(tripId: string, newId: NewId, dayIndex: number, date: string | null, sortKey: string): { day: Day; plan: DayPlan } {
  const day: Day = { id: newId(), tripId, dayIndex, date, title: "", colour: null, notes: "", notesYdoc: null, timezone: null, collapsed: false, hiddenOnMap: false, sortKey };
  const plan: DayPlan = { id: newId(), tripId, dayId: day.id, label: "A", title: "", isPrimary: true, hiddenOnMap: false, sortKey: "a0" };
  return { day, plan };
}

export function buildNewTrip(input: NewTripInput, newId: NewId): TripBundle {
  const n = Math.min(MAX_DAYS, Math.max(1, tripLength(input.startDate, input.endDate, input.numDays)));
  const first = input.destinations.find((d) => d.lat != null && d.lng != null);
  const trip: Trip = {
    id: newId(),
    title: input.title?.trim() || defaultTitle(input.destinations, n),
    description: "",
    coverPath: null,
    destinationLabel: input.destinations.map((d) => d.name.trim()).filter(Boolean).join(", "),
    center: first ? { lat: first.lat!, lng: first.lng! } : null,
    startDate: input.startDate,
    endDate: input.startDate ? addDays(input.startDate, n - 1) : null,
    numDays: n,
    timezone: first?.timezone ?? input.destinations[0]?.timezone ?? "UTC",
    visibility: "private",
    shareToken: null,
    currency: first?.currency ?? input.homeCurrency ?? "USD",
    homeCurrency: input.homeCurrency,
    homeRate: null,
    homeRateDate: null,
    budgetAmount: null,
    notes: "",
    cityPack: first?.cityPack ?? null,
  };
  const keys = initialKeys(n);
  const made = keys.map((k, i) => makeDay(trip.id, newId, i, trip.startDate ? addDays(trip.startDate, i) : null, k));
  const list: List = { id: newId(), tripId: trip.id, title: DEFAULT_LIST_TITLE, colour: null, icon: null, collapsed: false, sortKey: "a0" };
  const members: Member[] = [
    { id: newId(), tripId: trip.id, userId: input.owner.userId, displayName: input.owner.displayName, inviteEmail: null, role: "owner", status: "active" },
    ...input.invites.map((v) => ({
      id: newId(), tripId: trip.id, userId: null, displayName: v.email.split("@")[0], inviteEmail: v.email.toLowerCase(), role: v.role, status: "pending" as const,
    })),
  ];
  return {
    trip, members, days: made.map((m) => m.day), plans: made.map((m) => m.plan), lists: [list],
    items: [], reservations: [], attachments: [], comments: [], expenses: [], settlements: [], checklists: [],
  };
}

export interface DateChange {
  startDate: string | null;
  /** dated: end date; undated: numDays */
  endDate: string | null;
  numDays: number;
}

/** What to do with items on days that disappear. */
export type ShrinkStrategy = "delete" | "move";

export interface TripChangeSet {
  tripId: string;
  trip: Pick<Trip, "startDate" | "endDate" | "numDays">;
  insertDays: Day[];
  insertPlans: DayPlan[];
  insertLists: List[];
  updateDays: Pick<Day, "id" | "date" | "dayIndex">[];
  deleteDayIds: string[];
  moveItems: Pick<Item, "id" | "dayPlanId" | "listId" | "sortKey">[];
}

/** Items that would be lost or moved if the trip shrinks to `numDays`. */
export function itemsOnRemovedDays(b: TripBundle, numDays: number): Item[] {
  const removed = new Set(bySortKey(b.days).slice(numDays).map((d) => d.id));
  const plans = new Set(b.plans.filter((p) => removed.has(p.dayId)).map((p) => p.id));
  return b.items.filter((i) => i.dayPlanId && plans.has(i.dayPlanId));
}

export function changeDates(b: TripBundle, change: DateChange, strategy: ShrinkStrategy, newId: NewId): TripChangeSet {
  const n = Math.min(MAX_DAYS, Math.max(1, tripLength(change.startDate, change.endDate, change.numDays)));
  const start = change.startDate;
  const days = bySortKey(b.days);
  const keep = days.slice(0, n);
  const out: TripChangeSet = {
    tripId: b.trip.id,
    trip: { startDate: start, endDate: start ? addDays(start, n - 1) : null, numDays: n },
    insertDays: [], insertPlans: [], insertLists: [], updateDays: [], deleteDayIds: [], moveItems: [],
  };
  keep.forEach((d, i) => {
    const date = start ? addDays(start, i) : null;
    if (d.date !== date || d.dayIndex !== i) out.updateDays.push({ id: d.id, date, dayIndex: i });
  });
  if (n > days.length) {
    const last = days[days.length - 1]?.sortKey ?? null;
    keysBetween(last, null, n - days.length).forEach((k, j) => {
      const i = days.length + j;
      const { day, plan } = makeDay(b.trip.id, newId, i, start ? addDays(start, i) : null, k);
      out.insertDays.push(day);
      out.insertPlans.push(plan);
    });
  }
  const removed = days.slice(n);
  out.deleteDayIds = removed.map((d) => d.id);
  if (removed.length && strategy === "move") {
    let list = bySortKey(b.lists).find((l) => l.title === DEFAULT_LIST_TITLE);
    if (!list) {
      const lastList = bySortKey(b.lists).at(-1)?.sortKey ?? null;
      list = { id: newId(), tripId: b.trip.id, title: DEFAULT_LIST_TITLE, colour: null, icon: null, collapsed: false, sortKey: keyBetween(lastList, null) };
      out.insertLists.push(list);
    }
    const inList = bySortKey(b.items.filter((i) => i.listId === list!.id));
    const moving = removed.flatMap((d) => {
      const plans = bySortKey(b.plans.filter((p) => p.dayId === d.id)).sort((x, y) => Number(y.isPrimary) - Number(x.isPrimary));
      return plans.flatMap((p) => bySortKey(b.items.filter((i) => i.dayPlanId === p.id)));
    });
    const keys = keysBetween(inList.at(-1)?.sortKey ?? null, null, moving.length);
    out.moveItems = moving.map((it, k) => ({ id: it.id, dayPlanId: null, listId: list!.id, sortKey: keys[k] }));
  }
  return out;
}

/** Apply a change set to a bundle (fixture store, and optimistic updates later). */
export function applyChangeSet(b: TripBundle, c: TripChangeSet): TripBundle {
  const deleted = new Set(c.deleteDayIds);
  const deletedPlans = new Set(b.plans.filter((p) => deleted.has(p.dayId)).map((p) => p.id));
  const moved = new Map(c.moveItems.map((m) => [m.id, m]));
  const upd = new Map(c.updateDays.map((u) => [u.id, u]));
  return {
    ...b,
    trip: { ...b.trip, ...c.trip },
    days: [...b.days.filter((d) => !deleted.has(d.id)).map((d) => (upd.has(d.id) ? { ...d, ...upd.get(d.id)! } : d)), ...c.insertDays],
    plans: [...b.plans.filter((p) => !deletedPlans.has(p.id)), ...c.insertPlans],
    lists: [...b.lists, ...c.insertLists],
    items: b.items
      .map((i) => (moved.has(i.id) ? { ...i, ...moved.get(i.id)! } : i))
      .filter((i) => !(i.dayPlanId && deletedPlans.has(i.dayPlanId))),
    checklists: b.checklists.map((cl) => (cl.dayId && deleted.has(cl.dayId) ? { ...cl, dayId: null } : cl)),
  };
}
