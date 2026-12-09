/** Every place an item can go ("Move to"), in planner order, with a readable label. */
import type { Target } from "@/domain/item-ops";
import { fmtDay } from "@/lib/format";
import type { TripView } from "./derive";

export interface MoveTarget {
  key: string;
  /** short, e.g. "Day 3" or "Day 3, Plan B" */
  label: string;
  /** e.g. "Mon 28 Dec" */
  detail: string;
  colour: string;
  target: Target;
  dayId: string;
}

export type TargetLabeler = (n: number, plan: string | null) => string;

export function moveTargets(view: TripView, label: TargetLabeler): MoveTarget[] {
  const out: MoveTarget[] = [];
  for (const d of view.days)
    for (const p of d.plans)
      out.push({
        key: `p:${p.plan.id}`,
        label: label(d.n, d.plans.length > 1 ? p.plan.label : null),
        detail: d.date ? fmtDay(d.date) : "",
        colour: d.colour,
        target: { dayPlanId: p.plan.id },
        dayId: d.day.id,
      });
  return out;
}

export const targetKey = (t: Target) => `p:${t.dayPlanId}`;

export const findTarget = (ts: MoveTarget[], t: Target) => ts.find((x) => x.key === targetKey(t));
