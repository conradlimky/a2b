import { describe, expect, it } from "vitest";
import { seoulTransitFare } from "@/city-packs/seoul.fixture";
import { dayTotals } from "@/features/planner/totals";
import { contrastRatio, GLYPH_DARK, GLYPH_LIGHT, textOn } from "@/lib/colour";
import { bySortKey } from "@/lib/order";
import { buildSeeds } from "@/seed";
import type { RouteResult } from "@/providers/routing/types";
import {
  applyItemUpdates,
  buildPlan,
  inTripOrder,
  nextPlanLabel,
  placeItems,
  promotePlan,
  swapPlans,
  visitSpan,
  withoutPlan,
} from "./plan-ops";
import type { TripBundle } from "./types";

const seoul = buildSeeds()[0];
const dayOn = (b: TripBundle, date: string) => {
  const start = new Date(`${b.trip.startDate}T00:00:00Z`).getTime();
  const k = Math.round((new Date(`${date}T00:00:00Z`).getTime() - start) / 86400000);
  return bySortKey(b.days)[k];
};
const planA = (b: TripBundle, dayId: string) => b.plans.find((p) => p.dayId === dayId && p.isPrimary)!;
const names = (b: TripBundle, pred: (i: TripBundle["items"][number]) => boolean) =>
  bySortKey(b.items.filter(pred)).map((i) => i.name);

describe("swapping two days", () => {
  const [mon, thu] = [planA(seoul, dayOn(seoul, "2026-12-28").id), planA(seoul, dayOn(seoul, "2027-01-01").id)];
  const on = (b: TripBundle, planId: string) => names(b, (i) => i.dayPlanId === planId);
  const apply = (b: TripBundle) => {
    const s = swapPlans(b, mon.id, thu.id);
    const titles = new Map(s.days.map((d) => [d.id, d.patch]));
    return { ...applyItemUpdates(b, s.items), days: b.days.map((d) => ({ ...d, ...titles.get(d.id) })) };
  };
  it("the class stays on its day and the hike's day slots in around it by time; twice is back to the start", () => {
    const b = apply(seoul);
    const after = bySortKey(b.items.filter((i) => i.dayPlanId === mon.id));
    expect(after.map((i) => i.name)).toContain("Achasan ridge to Yongmasan");
    expect(after.map((i) => i.name)).toContain("Class, City University");
    const times = after.map((i) => i.startTime);
    expect(times).toEqual([...times].sort());
    expect(on(b, thu.id)).toContain("Seoul Forest");
    expect(on(b, thu.id)).not.toContain("Class, City University");
    expect(b.days.find((d) => d.id === thu.dayId)!.title).toBe(seoul.days.find((d) => d.id === mon.dayId)!.title);
    const back = apply(b);
    expect([on(back, mon.id), on(back, thu.id)]).toEqual([on(seoul, mon.id), on(seoul, thu.id)]);
  });
  it("leaves visited stops where they were, and two empty plans alone", () => {
    const seen = { ...seoul, items: seoul.items.map((i) => (i.name === "Seoul Forest" ? { ...i, visited: true } : i)) };
    expect(on(apply(seen), mon.id)).toContain("Seoul Forest");
    expect(swapPlans({ ...seoul, items: [] }, mon.id, thu.id)).toEqual({ items: [], days: [] });
  });
});

describe("placing items", () => {
  const fri = planA(seoul, dayOn(seoul, "2027-01-01").id);
  const sat = planA(seoul, dayOn(seoul, "2027-01-02").id);
  const tosok = seoul.items.find((i) => i.name === "Tosokchon")!;

  it("moves an item from Fri 1 Jan onto Sat 2 Jan at an index, and back to the end of Friday", () => {
    const moved = applyItemUpdates(seoul, placeItems(seoul, [tosok.id], { dayPlanId: sat.id }, 1));
    expect(names(moved, (i) => i.dayPlanId === sat.id)[1]).toBe("Tosokchon");
    expect(names(moved, (i) => i.dayPlanId === fri.id)).not.toContain("Tosokchon");
    const n = moved.items.filter((i) => i.dayPlanId === fri.id).length;
    const back = applyItemUpdates(moved, placeItems(moved, [tosok.id], { dayPlanId: fri.id }, n));
    expect(names(back, (i) => i.dayPlanId === fri.id).at(-1)).toBe("Tosokchon");
  });

  it("reorders within a plan and keeps several moved items in order", () => {
    const before = names(seoul, (i) => i.dayPlanId === fri.id);
    const ids = bySortKey(seoul.items.filter((i) => i.dayPlanId === fri.id)).slice(-2).map((i) => i.id);
    const after = names(applyItemUpdates(seoul, placeItems(seoul, ids, { dayPlanId: fri.id }, 0)), (i) => i.dayPlanId === fri.id);
    expect(after).toEqual([...before.slice(-2), ...before.slice(0, -2)]);
  });

  it("orders a selection as it appears in the planner", () => {
    const first = bySortKey(seoul.items.filter((i) => i.dayPlanId === planA(seoul, bySortKey(seoul.days)[0].id).id))[0];
    expect(inTripOrder(seoul, [tosok.id, first.id])).toEqual([first.id, tosok.id]);
  });
});

describe("plans A/B", () => {
  const tue = dayOn(seoul, "2027-01-05");
  const dayPlans = seoul.plans.filter((p) => p.dayId === tue.id);
  const b = dayPlans.find((p) => !p.isPrimary)!;

  it("labels a new plan with the next free letter", () => {
    expect(nextPlanLabel([{ label: "A" }])).toBe("B");
    expect(nextPlanLabel([{ label: "A" }, { label: "C" }])).toBe("B");
    const p = buildPlan(seoul, tue.id, "new");
    expect(p.label).toBe("C");
    expect(p.isPrimary).toBe(false);
    expect(dayPlans.every((x) => x.sortKey < p.sortKey)).toBe(true);
  });

  it("promotes B to A: letters and position swap, one primary, items stay", () => {
    const plans = promotePlan(seoul.plans, b.id);
    const mine = plans.filter((p) => p.dayId === tue.id);
    expect(mine.filter((p) => p.isPrimary).map((p) => p.id)).toEqual([b.id]);
    expect(mine.find((p) => p.id === b.id)!.label).toBe("A");
    expect(new Set(mine.map((p) => p.label)).size).toBe(mine.length);
    expect(promotePlan(plans, b.id)).toBe(plans);
  });

  it("deletes a plan B with its items but never plan A", () => {
    const out = withoutPlan(seoul, b.id);
    expect(out.items.some((i) => i.dayPlanId === b.id)).toBe(false);
    expect(withoutPlan(seoul, planA(seoul, tue.id).id)).toBe(seoul);
  });
});

describe("times and totals", () => {
  it("uses the kind's default length when an item has no duration", () => {
    expect(visitSpan({ startTime: "10:00", durationMinutes: null, kind: "cafe", type: "place" })).toEqual({ start: 600, end: 645, assumed: true });
    expect(visitSpan({ startTime: "10:00", durationMinutes: 30, kind: "cafe", type: "place" })).toEqual({ start: 600, end: 630, assumed: false });
    expect(visitSpan({ startTime: null, durationMinutes: 30, kind: "cafe", type: "place" })).toBeNull();
  });

  it("adds up legs and stop costs", () => {
    const route = (seconds: number, meters: number, fare: number | null): { route: RouteResult } => ({
      route: { seconds, meters, fare, path: [], steps: [], quality: "estimate", provider: "mock" },
    });
    const items = seoul.items.filter((i) => i.cost).slice(0, 2);
    const t = dayTotals(items, [route(600, 3000, 1550), route(300, 400, null)], seoul.trip.currency);
    expect(t).toMatchObject({ travelSeconds: 900, meters: 3400, fares: 1550, faresPartial: true, estimate: true });
    expect(t.costs).toBe(items.reduce((s, i) => s + (i.cost ?? 0), 0));
    // a leg priced in another city's money counts for time and distance, not for the fares
    const legs = [route(600, 3000, 1550), route(300, 400, 209)];
    expect(dayTotals(items, legs, seoul.trip.currency, (l) => l !== legs[1])).toMatchObject({ travelSeconds: 900, meters: 3400, fares: 1550, faresPartial: true });
  });

  it("prices a 12 km Seoul subway ride at ₩1,650", () => {
    expect(seoulTransitFare(12)).toBe(1650);
    expect(seoulTransitFare(10)).toBe(1550);
  });
});

describe("day colour override (§4.9)", () => {
  it("flips the glyph colour by luminance", () => {
    expect(textOn("#E11D48")).toBe(GLYPH_LIGHT);
    expect(textOn("#FDE68A")).toBe(GLYPH_DARK);
    expect(contrastRatio("#E11D48", textOn("#E11D48"))).toBeGreaterThanOrEqual(4.5);
  });
});
