import type { LatLng } from "@/lib/geo";
import type { RoutingProvider } from "../routing/types";
import type { OptimiseRequest, OptimiseResult, RouteOptimiser } from "./types";

/**
 * Local fallback optimiser: nearest-neighbour start, then 2-opt improvement over the free
 * positions. Locked stops (and fixed first/last) never move. Costs come from a routing matrix.
 */
export function solve(cost: number[][], fixed: boolean[], startIdx: number | null, endIdx: number | null): number[] {
  const n = fixed.length;
  const tour = [...Array(n).keys()];
  const free = tour.filter((i) => !fixed[i]);
  const prevOf = (pos: number, order: number[]) => (pos === 0 ? startIdx : order[pos - 1]);
  // nearest neighbour fill of the free slots, walking left to right
  const order: number[] = [...tour];
  const remaining = new Set(free);
  for (let pos = 0; pos < n; pos++) {
    if (fixed[pos]) continue;
    const p = prevOf(pos, order);
    let best = -1;
    let bestC = Infinity;
    for (const c of remaining) {
      const d = p == null ? 0 : cost[p][c];
      if (d < bestC) {
        bestC = d;
        best = c;
      }
    }
    order[pos] = best;
    remaining.delete(best);
  }
  const total = (o: number[]) => {
    let s = 0;
    for (let k = 0; k < n; k++) {
      const p = prevOf(k, o);
      if (p != null) s += cost[p][o[k]];
    }
    if (endIdx != null && n) s += cost[o[n - 1]][endIdx];
    return s;
  };
  // 2-opt: reverse runs of free positions while it helps
  let improved = true;
  let guard = 0;
  while (improved && guard++ < 200) {
    improved = false;
    for (let i = 0; i < n - 1; i++) {
      if (fixed[i]) continue;
      for (let j = i + 1; j < n; j++) {
        if (fixed[j]) break;
        const cand = [...order.slice(0, i), ...order.slice(i, j + 1).reverse(), ...order.slice(j + 1)];
        if (total(cand) + 1e-9 < total(order)) {
          order.splice(0, n, ...cand);
          improved = true;
        }
      }
    }
  }
  return order;
}

export function localOptimiser(routing: RoutingProvider): RouteOptimiser {
  return {
    id: "local",
    async optimise(req: OptimiseRequest): Promise<OptimiseResult> {
      const { stops } = req;
      const pts: LatLng[] = stops.map((s) => s.location);
      const startIdx = req.start ? pts.push(req.start) - 1 : null;
      const endIdx = req.end ? pts.push(req.end) - 1 : null;
      const cost = await routing.matrix(pts, req.mode);
      const fixed = stops.map((s, k) => s.locked || (k === 0 && !!req.fixFirst) || (k === stops.length - 1 && !!req.fixLast));
      const n = stops.length;
      const total = (o: number[]) =>
        o.reduce((s, c, k) => s + (k ? cost[o[k - 1]][c] : startIdx != null ? cost[startIdx][c] : 0), 0) +
        (endIdx != null && n ? cost[o[n - 1]][endIdx] : 0);
      const identity = [...Array(n).keys()];
      const order = n < 3 ? identity : solve(cost, fixed, startIdx, endIdx);
      return { order: order.map((k) => stops[k].id), seconds: total(order), originalSeconds: total(identity), provider: "local" };
    },
  };
}
