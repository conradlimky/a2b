/** Pure day totals for one plan: travel time, distance, fares and stop costs. */
import type { Item } from "@/domain/types";
import type { RouteResult } from "@/providers/routing/types";

export interface DayTotals {
  stops: number;
  travelSeconds: number;
  meters: number;
  /** sum of known fares, in the day's fare currency */
  fares: number;
  /** some legs had no fare estimate */
  faresPartial: boolean;
  /** stop costs in the trip currency */
  costs: number;
  /** any leg is an estimate (straight line × 1.3), not a looked-up route */
  estimate: boolean;
}

export function dayTotals<L extends { route: RouteResult }>(
  items: Item[],
  legs: Iterable<L>,
  currency: string,
  /** false for a leg whose fare is in another city's money: it stays out of the sum */
  inFares: (leg: L) => boolean = () => true,
): DayTotals {
  const t: DayTotals = {
    stops: items.filter((i) => i.type === "place").length,
    travelSeconds: 0,
    meters: 0,
    fares: 0,
    faresPartial: false,
    costs: 0,
    estimate: false,
  };
  for (const leg of legs) {
    const { route } = leg;
    t.travelSeconds += route.seconds;
    t.meters += route.meters;
    if (route.fare == null || !inFares(leg)) t.faresPartial = true;
    else t.fares += route.fare;
    if (route.quality === "estimate") t.estimate = true;
  }
  for (const i of items)
    if (i.cost && (i.costCurrency == null || i.costCurrency === currency)) t.costs += i.cost;
  return t;
}
