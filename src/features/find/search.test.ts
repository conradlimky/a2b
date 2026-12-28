import { describe, expect, it } from "vitest";
import { SLOTS, type Slot } from "@/domain/packing";
import type { Checklist, TripBundle } from "@/domain/types";
import { deriveTrip } from "@/features/planner/derive";
import { buildSeeds } from "@/seed";
import { findInTrip, rank } from "./search";

const [seoul] = buildSeeds();
const slots = Object.fromEntries(SLOTS.map((s) => [s, `Slot ${s}`])) as Record<Slot, string>;
const list = (kind: Checklist["kind"], title: string, items: Partial<Checklist["items"][number]>[], slotNames = {}): Checklist => ({
  id: kind, tripId: seoul.trip.id, dayId: null, title, kind, sortKey: "z", slotNames,
  items: items.map((i, n) => ({ id: `${kind}${n}`, text: "", done: false, assigneeId: null, amount: null, currency: null, sortKey: `a${n}`, ...i })),
});
const trip: TripBundle = {
  ...seoul,
  checklists: [
    list("packing", "Packing", [{ text: "Travel adaptor", done: true, slot: "pocket", qty: 2 }, { text: "Beanie", slot: "A" }], { pocket: "Electronics" }),
    list("shopping", "Shopping", [{ text: "Café mug", shop: "Onion" }]),
  ],
};
const find = (q: string) => findInTrip(deriveTrip(trip), q, slots);

describe("find in this trip", () => {
  it("ranks the start of a name, then a word in it, then inside it, then the details", () => {
    expect(rank(["muse"], "Museum of Kimchi", "")).toBe(0);
    expect(rank(["kim"], "Museum of Kimchi", "")).toBe(1);
    expect(rank(["seum"], "Museum of Kimchi", "")).toBe(2);
    expect(rank(["closed"], "Museum of Kimchi", "Closed Mondays")).toBe(3);
    expect(rank(["museum", "tokyo"], "Museum of Kimchi", "")).toBeNull();
  });

  it("finds a stop with its day, and says where a packed thing is", () => {
    expect(find("everland")).toContainEqual(expect.objectContaining({ kind: "stop", name: "Everland", plan: null }));
    expect(find("adaptor")).toEqual([expect.objectContaining({ kind: "packing", slot: "pocket", slotName: "Electronics", qty: 2 })]);
    expect(find("electronics")[0]).toMatchObject({ name: "Travel adaptor" });
    expect(find("beanie")[0]).toMatchObject({ slot: null, slotName: "" });
  });

  it("puts a stop before the day named after it", () => {
    const day = trip.days[2];
    const stop = trip.items.find((i) => !i.reservationId && trip.plans.some((p) => p.id === i.dayPlanId && p.dayId === day.id))!;
    const named = { ...trip, days: trip.days.map((d) => (d.id === day.id ? { ...d, title: `${stop.name} and more` } : d)) };
    expect(findInTrip(deriveTrip(named), stop.name, slots).map((h) => h.kind).slice(0, 2)).not.toContain("day");
    expect(findInTrip(deriveTrip(named), `${stop.name} and more`, slots)[0]).toMatchObject({ kind: "day", day: 3 });
  });

  it("ignores accents and case, reads the shop, and finds nothing for spaces", () => {
    expect(find("CAFE mug")).toEqual([expect.objectContaining({ kind: "shopping", bought: false })]);
    expect(find("mug onion")).toHaveLength(1);
    expect(find("   ")).toEqual([]);
  });

  it("a booking comes up once, not again as the stops made from it", () => {
    const r = trip.reservations[0];
    expect(find(r.title).filter((h) => h.name === r.title)).toEqual([expect.objectContaining({ kind: "booking", id: r.id })]);
  });
});
