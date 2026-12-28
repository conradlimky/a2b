import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { withoutExpense } from "./budget-ops";
import { withoutChecklistItem } from "./checklist-ops";
import { buildPlan, promotePlan, withoutPlan } from "./plan-ops";
import { applyBooking, syncBookingItems, withoutBooking } from "./reservations";
import type { TripBundle } from "./types";
import { applyTripRestore, diffTrip, noChanges, restoreTrip } from "./undo-trip";

const [seoul] = buildSeeds();
const byId = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => a.id.localeCompare(b.id));
const norm = (b: TripBundle) => ({
  plans: byId(b.plans), days: byId(b.days), items: byId(b.items), reservations: byId(b.reservations), attachments: byId(b.attachments),
  checklists: byId(b.checklists), expenses: byId(b.expenses),
});
/** undo then redo, in the optimistic cache: both sides come back exactly */
function roundTrip(before: TripBundle, after: TripBundle) {
  const c = diffTrip(before, after);
  expect(noChanges(c)).toBe(false);
  const undone = applyTripRestore(after, restoreTrip(after, c, "before"));
  expect(norm(undone)).toEqual(norm(before));
  expect(norm(applyTripRestore(undone, restoreTrip(undone, c, "after")))).toEqual(norm(after));
  return c;
}
const withPlanB = seoul.plans.find((p) => !p.isPrimary)!;

describe("undo beyond items (D92)", () => {
  it("taking an edit back to things on a list keeps what was changed since, and what's gone stays gone", () => {
    const list = seoul.checklists.find((c) => c.items.length > 2)!;
    const [one, two] = list.items;
    const set = (b: TripBundle, id: string, x: Partial<typeof one>): TripBundle =>
      ({ ...b, checklists: b.checklists.map((c) => ({ ...c, items: c.items.map((i) => (i.id === id ? { ...i, ...x } : i)) })) });
    const packed = set(set(seoul, one.id, { done: true }), two.id, { done: true });
    const out = set(set(packed, one.id, { done: false }), two.id, { done: false });
    const c = roundTrip(packed, out);
    const since = withoutChecklistItem(set(out, one.id, { text: "Wool socks", qty: 4 }), two.id);
    expect(restoreTrip(since, c, "before").thingsSave.map((x) => x.item)).toEqual([expect.objectContaining({ id: one.id, text: "Wool socks", qty: 4, done: true })]);
  });

  it("a deleted expense comes back with its shares", () => {
    expect(seoul.expenses.length).toBeGreaterThan(0);
    roundTrip(seoul, withoutExpense(seoul, seoul.expenses[0].id));
  });

  it("a thing deleted from Packing or Shopping comes back where it was", () => {
    const list = seoul.checklists.find((c) => c.items.length > 2)!;
    const gone = withoutChecklistItem(seoul, list.items[1].id);
    roundTrip(seoul, gone);
    // nothing to put it back on if the list itself has gone since
    expect(restoreTrip({ ...gone, checklists: [] }, diffTrip(seoul, gone), "before").thingsSave).toEqual([]);
  });

  it("adding a plan, then deleting a plan with its stops", () => {
    const d1 = seoul.days[0];
    const added = { ...seoul, plans: [...seoul.plans, buildPlan(seoul, d1.id, "plan-new")] };
    roundTrip(seoul, added);
    const gone = withoutPlan(seoul, withPlanB.id);
    expect(gone.items.length).toBeLessThan(seoul.items.length);
    const r = restoreTrip(gone, diffTrip(seoul, gone), "before");
    expect(r.plansAdd.map((p) => p.id)).toEqual([withPlanB.id]);
    expect(r.items.add.length).toBe(seoul.items.length - gone.items.length);
    // redo removes the plan in one write, not stop by stop
    const redo = restoreTrip(seoul, diffTrip(seoul, gone), "after");
    expect(redo).toMatchObject({ plansRemove: [withPlanB.id], items: { remove: [] } });
    roundTrip(seoul, gone);
  });

  it("promoting a plan is undone by promoting the old Plan A back", () => {
    const after = { ...seoul, plans: promotePlan(seoul.plans, withPlanB.id) };
    const c = roundTrip(seoul, after);
    const oldA = seoul.plans.find((p) => p.dayId === withPlanB.dayId && p.isPrimary)!;
    expect(restoreTrip(after, c, "before").promote).toEqual([oldA.id]);
  });

  it("a day's colour and title are recorded; collapsing is not", () => {
    const d = seoul.days[2];
    const set = (patch: object) => ({ ...seoul, days: seoul.days.map((x) => (x.id === d.id ? { ...x, ...patch } : x)) });
    expect(noChanges(diffTrip(seoul, set({ collapsed: !d.collapsed })))).toBe(true);
    const c = roundTrip(seoul, set({ colour: "#123456", title: "Snow day" }));
    expect(restoreTrip(set({ colour: "#123456", title: "Snow day" }), c, "before").dayPatch).toEqual([{ id: d.id, patch: { colour: d.colour, title: d.title } }]);
  });

  it("deleting a booking comes back with its itinerary entries in one save", () => {
    let n = 0;
    const r0 = seoul.reservations[0];
    const japan = applyBooking(seoul, r0, syncBookingItems(seoul, r0, () => `entry-${++n}`)); // its check-in/out entries on the days
    const r = r0;
    expect(n).toBeGreaterThan(0);
    const linked = japan.items.filter((i) => i.reservationId === r.id);
    const gone = withoutBooking(japan, r.id);
    const back = restoreTrip(gone, diffTrip(japan, gone), "before");
    expect(back.bookings).toEqual([{ r, add: expect.arrayContaining(linked) }]);
    expect(back.items.add).toEqual([]);
    expect(restoreTrip(japan, diffTrip(japan, gone), "after")).toMatchObject({ bookingsRemove: [r.id], items: { remove: [] } });
    roundTrip(japan, gone);
    roundTrip(japan, { ...japan, reservations: japan.reservations.map((x) => (x.id === r.id ? { ...x, title: "Renamed" } : x)) });
  });
});
