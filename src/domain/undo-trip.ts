/**
 * Undo/redo beyond items (M17, D92): day plans (add, delete, promote, rename), a day's colour and
 * title, bookings (add, edit, delete), things on the Packing and Shopping lists, and expenses (add, delete). A change records each touched row before and after;
 * restoring writes one side back in an order the backends accept (bookings and plans before their
 * items, removals after). Pure.
 */
import { withExpense, withoutExpense } from "./budget-ops";
import { withChecklistItem, withoutChecklistItem } from "./checklist-ops";
import { promotePlan, type DayPatch, type PlanPatch } from "./plan-ops";
import { applyRestore, diffItems, restore, type ItemChange, type Restore } from "./undo";
import type { ChecklistItem, Day, DayPlan, Expense, Item, Reservation, TripBundle } from "./types";

export interface Change<T> {
  id: string;
  before: T | null;
  after: T | null;
}

/** a thing with the list it's on; `id` is the thing's */
interface Thing {
  id: string;
  checklistId: string;
  item: ChecklistItem;
}

export interface TripChanges {
  items: ItemChange[];
  plans: Change<DayPlan>[];
  days: Change<Day>[];
  bookings: Change<Reservation>[];
  things: Change<Thing>[];
  expenses: Change<Expense>[];
}

/** a day's colour and title are edits; collapsed and hidden are how someone is looking at it */
const DAY_KEYS = ["colour", "title"] as const satisfies readonly (keyof DayPatch)[];
const PLAN_KEYS = ["title", "hiddenOnMap"] as const satisfies readonly (keyof PlanPatch)[];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const pick = <T extends object>(x: T, keys: readonly (keyof T)[]) => keys.map((k) => x[k]);

/** Rows added, removed or changed (only `keys`, when given). */
export function diffRows<T extends { id: string }>(before: T[], after: T[], keys?: readonly (keyof T)[]): Change<T>[] {
  const a = new Map(before.map((x) => [x.id, x]));
  const b = new Map(after.map((x) => [x.id, x]));
  const out: Change<T>[] = [];
  for (const [id, x] of a) {
    const y = b.get(id) ?? null;
    if (!y || !same(keys ? pick(x, keys) : x, keys ? pick(y, keys) : y)) out.push({ id, before: x, after: y });
  }
  for (const [id, y] of b) if (!a.has(id)) out.push({ id, before: null, after: y });
  return out;
}

const thingsOf = (b: TripBundle): Thing[] => b.checklists.flatMap((c) => c.items.map((item) => ({ id: item.id, checklistId: c.id, item })));

export function diffTrip(prev: TripBundle, next: TripBundle): TripChanges {
  return {
    items: diffItems(prev.items, next.items),
    plans: diffRows(prev.plans, next.plans),
    days: diffRows(prev.days, next.days, DAY_KEYS),
    bookings: diffRows(prev.reservations, next.reservations),
    things: prev.checklists === next.checklists ? [] : diffRows(thingsOf(prev), thingsOf(next)),
    // only whole expenses: one whose stop went away keeps later edits
    expenses: diffRows(prev.expenses, next.expenses).filter((x) => !x.before || !x.after),
  };
}

export const noChanges = (c: TripChanges) => !c.items.length && !c.plans.length && !c.days.length && !c.bookings.length && !c.things.length && !c.expenses.length;

export interface TripRestore {
  /** upserted first, each with the items of a booking that comes back with it */
  bookings: { r: Reservation; add: Item[] }[];
  plansAdd: DayPlan[];
  items: Restore;
  promote: string[];
  planPatch: { id: string; patch: PlanPatch }[];
  dayPatch: { id: string; patch: DayPatch }[];
  plansRemove: string[];
  bookingsRemove: string[];
  thingsSave: { checklistId: string; item: ChecklistItem }[];
  thingsRemove: string[];
  expensesSave: Expense[];
  expensesRemove: string[];
}

function patchOf<T extends object>(have: T, want: T, keys: readonly (keyof T)[]): Partial<T> | null {
  const p: Partial<T> = {};
  for (const k of keys) if (!same(have[k], want[k])) p[k] = want[k];
  return Object.keys(p).length ? p : null;
}

/** The writes that take the trip to one side ("before" = undo, "after" = redo) of the changes. */
export function restoreTrip(b: TripBundle, c: TripChanges, side: "before" | "after"): TripRestore {
  const out: TripRestore = { bookings: [], plansAdd: [], items: restore(b.items, c.items, side), promote: [], planPatch: [], dayPatch: [], plansRemove: [], bookingsRemove: [], thingsSave: [], thingsRemove: [], expensesSave: [], expensesRemove: [] };
  const fresh = new Set<string>();
  for (const x of c.bookings) {
    const want = x[side];
    const have = b.reservations.find((r) => r.id === x.id) ?? null;
    if (!want) {
      if (have) out.bookingsRemove.push(x.id);
    } else if (!have || !same(have, want)) {
      out.bookings.push({ r: want, add: [] });
      if (!have) fresh.add(want.id);
    }
  }
  for (const x of c.plans) {
    const want = x[side];
    const have = b.plans.find((p) => p.id === x.id) ?? null;
    if (!want) {
      if (have && !have.isPrimary) out.plansRemove.push(x.id);
      continue;
    }
    if (!have) {
      out.plansAdd.push(want);
      continue;
    }
    if (want.isPrimary && !have.isPrimary) out.promote.push(want.id);
    const patch = patchOf(have, want, PLAN_KEYS);
    if (patch) out.planPatch.push({ id: x.id, patch });
  }
  for (const x of c.days) {
    const want = x[side];
    const have = b.days.find((d) => d.id === x.id);
    const patch = want && have && patchOf(have, want, DAY_KEYS);
    if (patch) out.dayPatch.push({ id: x.id, patch });
  }
  for (const x of c.things) {
    const want = x[side];
    const from = x[side === "before" ? "after" : "before"];
    if (want && from) {
      // an edit: only what it changed goes back, on the thing as it is now
      const list = b.checklists.find((l) => l.items.some((i) => i.id === x.id));
      const have = list?.items.find((i) => i.id === x.id);
      const patch = patchOf(from.item, want.item, Object.keys({ ...from.item, ...want.item }) as (keyof ChecklistItem)[]);
      if (list && have && patch) out.thingsSave.push({ checklistId: list.id, item: { ...have, ...patch } });
    } else if (!want) out.thingsRemove.push(x.id);
    else if (b.checklists.some((l) => l.id === want.checklistId)) out.thingsSave.push({ checklistId: want.checklistId, item: want.item });
  }
  for (const x of c.expenses) {
    const want = x[side];
    if (want) out.expensesSave.push(want);
    else out.expensesRemove.push(x.id);
  }
  // a booking that comes back brings its own itinerary entries (one write, as when it was saved)
  out.items.add = out.items.add.filter((i) => {
    const owner = i.reservationId && fresh.has(i.reservationId) && out.bookings.find((x) => x.r.id === i.reservationId);
    if (owner) owner.add.push(i);
    return !owner;
  });
  // rows that go with a removed plan or booking aren't removed one by one
  const goneWith = (id: string) => {
    const i = b.items.find((x) => x.id === id);
    return !!i && (out.plansRemove.includes(i.dayPlanId) || (!!i.reservationId && out.bookingsRemove.includes(i.reservationId)));
  };
  out.items.remove = out.items.remove.filter((id) => !goneWith(id));
  return out;
}

/** The trip after a restore, for the optimistic cache. */
export function applyTripRestore(b: TripBundle, r: TripRestore): TripBundle {
  const saved = new Map(r.bookings.map((x) => [x.r.id, x.r]));
  const goneBookings = new Set(r.bookingsRemove);
  const gonePlans = new Set(r.plansRemove);
  let plans = [...b.plans, ...r.plansAdd];
  for (const id of r.promote) plans = promotePlan(plans, id);
  const planPatch = new Map(r.planPatch.map((x) => [x.id, x.patch]));
  const dayPatch = new Map(r.dayPatch.map((x) => [x.id, x.patch]));
  const items = applyRestore(b.items, { ...r.items, add: [...r.items.add, ...r.bookings.flatMap((x) => x.add)] });
  const lists = r.thingsRemove.reduce(withoutChecklistItem, r.thingsSave.reduce(withChecklistItem, b));
  const money = r.expensesRemove.reduce(withoutExpense, r.expensesSave.reduce(withExpense, lists));
  return {
    ...money,
    reservations: [...b.reservations.map((x) => saved.get(x.id) ?? x), ...r.bookings.map((x) => x.r).filter((x) => !b.reservations.some((y) => y.id === x.id))]
      .filter((x) => !goneBookings.has(x.id)),
    plans: plans.filter((p) => !gonePlans.has(p.id)).map((p) => (planPatch.has(p.id) ? { ...p, ...planPatch.get(p.id) } : p)),
    days: b.days.map((d) => (dayPatch.has(d.id) ? { ...d, ...dayPatch.get(d.id) } : d)),
    items: items.filter((i) => !gonePlans.has(i.dayPlanId) && !(i.reservationId && goneBookings.has(i.reservationId))),
    attachments: b.attachments.filter((a) => !(a.reservationId && goneBookings.has(a.reservationId))),
  };
}
