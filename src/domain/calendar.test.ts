import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { bySortKey } from "@/lib/order";
import type { Item } from "./types";
import { calendarPatch, hourRange, lanes, snap } from "./calendar";

const [seoul] = buildSeeds();
const base = seoul.items[0];
const mk = (id: string, sortKey: string, startTime: string | null, planId = "p1"): Item =>
  ({ ...base, id, name: id, sortKey, startTime, durationMinutes: 60, dayPlanId: planId });

describe("calendar", () => {
  const a = mk("a", "a0", "09:00");
  const b = mk("b", "a1", "12:00");
  const c = mk("c", "a2", "15:00");
  const plans = new Map([["p1", [a, b, c]], ["p2", [mk("d", "a0", "10:00", "p2")]]]);

  it("a later time moves the stop after the stops it now follows", () => {
    const p = calendarPatch(plans, a, { itemId: "a", planId: "p1", start: 13 * 60, duration: 60 });
    expect(p.startTime).toBe("13:00");
    const after = bySortKey([{ ...a, ...p }, b, c]).map((i) => i.id);
    expect(after).toEqual(["b", "a", "c"]);
  });

  it("a small nudge keeps the order (and the sort key)", () => {
    const p = calendarPatch(plans, b, { itemId: "b", planId: "p1", start: 12 * 60 + 30, duration: 90 });
    expect(p).toEqual({ startTime: "12:30", durationMinutes: 90 });
  });

  it("another day's plan: placed by time there", () => {
    const p = calendarPatch(plans, c, { itemId: "c", planId: "p2", start: 8 * 60, duration: 45 });
    expect(p.dayPlanId).toBe("p2");
    expect(p.sortKey! < "a0").toBe(true);
  });

  it("overlapping blocks sit side by side; the rest keep the full width", () => {
    const r = lanes([
      { id: "a", start: 540, end: 660 },
      { id: "b", start: 600, end: 620 },
      { id: "c", start: 620, end: 700 }, // b's place is free again
      { id: "d", start: 700, end: 760 },
    ]);
    expect(Object.fromEntries(r)).toEqual({ a: { lane: 0, of: 2 }, b: { lane: 1, of: 2 }, c: { lane: 1, of: 2 }, d: { lane: 0, of: 1 } });
  });

  it("snaps to 15 minutes; the hour range widens for early and late stops", () => {
    expect(snap(9 * 60 + 7)).toBe(9 * 60);
    expect(snap(9 * 60 + 8)).toBe(9 * 60 + 15);
    expect(hourRange([{ start: 7 * 60, end: 9 * 60 }])).toEqual([360, 1440]);
    expect(hourRange([{ start: 5 * 60 + 30, end: 25 * 60 }])).toEqual([300, 1500]);
  });
});
