/** Fixture planner writes: batched item moves, day patches, plans A/B. Same rules as the RPCs and RLS. */
import { targetExists } from "@/domain/item-ops";
import { applyItemUpdates, promotePlan, withoutPlan } from "@/domain/plan-ops";
import { RepoError, type TripRepository } from "../types";
import { tripFor, write } from "./access";
import { load } from "./store";

type PlannerMethods = Pick<
  TripRepository,
  "updateItems" | "updateDay" | "addPlan" | "updatePlan" | "promotePlan" | "deletePlan"
>;

const HEX6 = /^#[0-9a-f]{6}$/i;

export const plannerMethods: PlannerMethods = {
  async updateItems(tripId, updates) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    for (const u of updates) {
      const item = b.items.find((x) => x.id === u.id);
      if (!item) throw new RepoError("not_found", "That item is gone.");
      const next = { ...item, ...u.patch };
      const target = next.dayPlanId ? { dayPlanId: next.dayPlanId } : next.listId ? { listId: next.listId } : null;
      if (!target || (next.dayPlanId && next.listId) || !targetExists(b, target))
        throw new RepoError("invalid", "An item belongs to exactly one day or list.");
    }
    write(s, i, applyItemUpdates(b, updates));
  },
  async updateDay(tripId, dayId, patch) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    if (!b.days.some((d) => d.id === dayId)) throw new RepoError("not_found", "That day is gone.");
    if (patch.colour != null && !HEX6.test(patch.colour)) throw new RepoError("invalid", "Colours are #RRGGBB.");
    write(s, i, { ...b, days: b.days.map((d) => (d.id === dayId ? { ...d, ...patch } : d)) });
  },
  async addPlan(plan) {
    const s = load();
    const { b, i } = tripFor(s, plan.tripId, "editor");
    if (!b.days.some((d) => d.id === plan.dayId)) throw new RepoError("invalid", "That day isn't on this trip.");
    const same = b.plans.filter((p) => p.dayId === plan.dayId);
    if (plan.isPrimary || same.some((p) => p.label === plan.label || p.sortKey === plan.sortKey))
      throw new RepoError("invalid", "That plan letter is taken.");
    write(s, i, { ...b, plans: [...b.plans, plan] });
  },
  async updatePlan(tripId, planId, patch) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    if (!b.plans.some((p) => p.id === planId)) throw new RepoError("not_found", "That plan is gone.");
    write(s, i, { ...b, plans: b.plans.map((p) => (p.id === planId ? { ...p, ...patch } : p)) });
  },
  async promotePlan(tripId, planId) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    if (!b.plans.some((p) => p.id === planId)) throw new RepoError("not_found", "That plan is gone.");
    write(s, i, { ...b, plans: promotePlan(b.plans, planId) });
  },
  async deletePlan(tripId, planId) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    if (b.plans.find((p) => p.id === planId)?.isPrimary) throw new RepoError("invalid", "Plan A can't be deleted.");
    write(s, i, withoutPlan(b, planId));
  },
};
