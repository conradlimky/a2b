/** Before/after rows for the plans a proposal touches, for the review panel. */
import { bySortKey } from "@/lib/order";
import type { TripBundle } from "../types";
import { applyOps, type ProposalOps } from "./proposal";

export type RowState = "add" | "remove" | "time" | "in" | "out" | "same";

export interface DiffRow {
  id: string;
  name: string;
  /** start time after the change (before, for removed rows) */
  time: string | null;
  /** the old start time when it changed */
  was: string | null;
  state: RowState;
}

export interface DiffPlan {
  planId: string;
  label: string;
  title: string;
  isNew: boolean;
  rows: DiffRow[];
}

export interface DiffDay {
  dayId: string;
  n: number;
  date: string | null;
  plans: DiffPlan[];
}

export function proposalDiff(before: TripBundle, ops: ProposalOps): DiffDay[] {
  const after = applyOps(before, ops);
  const added = new Set(ops.add.map((i) => i.id));
  const removed = new Set(ops.remove);
  const prev = new Map(before.items.map((i) => [i.id, i]));
  const touched = new Set<string>([...ops.plans.map((p) => p.id), ...ops.add.map((i) => i.dayPlanId)]);
  for (const u of ops.update) {
    touched.add(prev.get(u.id)!.dayPlanId);
    if (u.patch.dayPlanId) touched.add(u.patch.dayPlanId);
  }
  for (const id of ops.remove) touched.add(prev.get(id)!.dayPlanId);
  const newPlans = new Set(ops.plans.map((p) => p.id));

  const planDiff = (planId: string): DiffPlan => {
    const plan = after.plans.find((p) => p.id === planId)!;
    const rows: DiffRow[] = bySortKey(after.items.filter((i) => i.dayPlanId === planId)).map((i) => {
      const old = prev.get(i.id);
      const state: RowState = added.has(i.id) ? "add" : old && old.dayPlanId !== planId ? "in" : old && old.startTime !== i.startTime ? "time" : "same";
      return { id: i.id, name: i.name, time: i.startTime, was: state === "time" ? (old?.startTime ?? null) : null, state };
    });
    const was = bySortKey(before.items.filter((i) => i.dayPlanId === planId));
    was.forEach((i, k) => {
      const now = after.items.find((x) => x.id === i.id);
      if (now && now.dayPlanId === planId) return;
      rows.splice(Math.min(k, rows.length), 0, { id: i.id, name: i.name, time: i.startTime, was: null, state: removed.has(i.id) ? "remove" : "out" });
    });
    return { planId, label: plan.label, title: plan.title, isNew: newPlans.has(planId), rows };
  };

  return bySortKey(after.days)
    .map((d, k) => ({
      dayId: d.id,
      n: k + 1,
      date: d.date,
      plans: bySortKey(after.plans.filter((p) => p.dayId === d.id && touched.has(p.id)))
        .sort((x, y) => Number(y.isPrimary) - Number(x.isPrimary))
        .map((p) => planDiff(p.id)),
    }))
    .filter((d) => d.plans.length);
}
