import type { DayPlan, Item } from "@/domain/types";
import { bySortKey } from "./order";

/**
 * Stop labels for one plan: places only, in order. Plan A gives "1, 2, 3…"; any other plan
 * prefixes its letter: "B1, B2…". Notes and checklists get no label.
 */
export function stopLabels(plan: Pick<DayPlan, "id" | "label" | "isPrimary">, items: Item[]): Map<string, string> {
  const out = new Map<string, string>();
  const prefix = plan.isPrimary ? "" : plan.label;
  let n = 0;
  for (const it of bySortKey(items.filter((i) => i.dayPlanId === plan.id)))
    if (it.type === "place") out.set(it.id, `${prefix}${++n}`);
  return out;
}
