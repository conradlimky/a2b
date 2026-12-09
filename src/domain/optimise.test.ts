import { describe, expect, it } from "vitest";
import { solve } from "@/providers/optimiser/local";
import { buildSeeds } from "@/seed";
import { applyItemUpdates } from "./plan-ops";
import { bySortKey } from "@/lib/order";
import { canOptimise, optimiseStops, reorder } from "./optimise";

const [seoul] = buildSeeds();

describe("optimise", () => {
  // a class day: Plan A of Mon 4 Jan has the locked class
  const plan = seoul.plans.find((p) => seoul.items.some((i) => i.dayPlanId === p.id && i.locked && /class/i.test(i.name)))!;
  const items = bySortKey(seoul.items.filter((i) => i.dayPlanId === plan.id));

  it("the class is an anchor; reordering keeps anchors and pin-less stops at their index", () => {
    const stops = optimiseStops(items);
    const cls = stops.find((s) => items.find((i) => i.id === s.id)!.name.match(/class/i))!;
    expect(cls.locked).toBe(true);
    // reverse every free stop
    const free = stops.filter((s) => !s.locked).map((s) => s.id).reverse();
    const order = stops.map((s) => (s.locked ? s.id : free.shift()!));
    const after = bySortKey(applyItemUpdates({ ...seoul, items }, reorder(items, order)).items);
    items.forEach((it, k) => {
      if (!optimiseStops([it]).length || optimiseStops([it])[0].locked) expect(after[k].id).toBe(it.id);
    });
    expect(new Set(after.map((i) => i.sortKey))).toEqual(new Set(items.map((i) => i.sortKey)));
  });

  it("2-opt never ends worse than nearest-neighbour and locked positions never move (random instances)", () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 40; n++) {
      const size = 5 + Math.floor(rnd() * 8);
      const xy = Array.from({ length: size }, () => [rnd(), rnd()]);
      const cost = xy.map((a) => xy.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])));
      const fixed = xy.map(() => rnd() < 0.25);
      const total = (o: number[]) => o.slice(1).reduce((s, c, k) => s + cost[o[k]][c], 0);
      const nn = solveNN(cost, fixed);
      const best = solve(cost, fixed, null, null);
      expect(total(best)).toBeLessThanOrEqual(total(nn) + 1e-9);
      fixed.forEach((f, k) => f && expect(best[k]).toBe(k));
      expect(new Set(best).size).toBe(size);
    }
  });

  it("keeping timed stops anchors every stop with a start time", () => {
    const timed = items.filter((i) => i.startTime && i.lat != null);
    expect(timed.length).toBeGreaterThan(0);
    for (const s of optimiseStops(items, true)) if (timed.some((i) => i.id === s.id)) expect(s.locked).toBe(true);
  });

  it("is offered when there are at least two free stops with pins", () => {
    expect(canOptimise(items)).toBe(optimiseStops(items).filter((s) => !s.locked).length >= 2);
  });
});

/** nearest-neighbour alone, as the 2-opt start */
function solveNN(cost: number[][], fixed: boolean[]) {
  const order = [...fixed.keys()];
  const left = new Set(order.filter((k) => !fixed[k]));
  for (let pos = 0; pos < order.length; pos++) {
    if (fixed[pos]) continue;
    const p = pos ? order[pos - 1] : null;
    let best = -1;
    let bc = Infinity;
    for (const c of left) {
      const d = p == null ? 0 : cost[p][c];
      if (d < bc) [bc, best] = [d, c];
    }
    order[pos] = best;
    left.delete(best);
  }
  return order;
}
