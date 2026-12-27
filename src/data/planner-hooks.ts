"use client";
/** Optimistic planner writes: moves of one or many items, day colour/title, plans A/B. */
import { useQueryClient } from "@tanstack/react-query";
import type { Target } from "@/domain/item-ops";
import {
  applyItemUpdates,
  buildPlan,
  inTripOrder,
  placeItems,
  promotePlan,
  swapPlans,
  withoutPlan,
  type DayPatch,
  type DaySwap,
  type ItemUpdate,
  type PlanPatch,
} from "@/domain/plan-ops";
import type { DayPlan, TripBundle } from "@/domain/types";
import { keys, useTripMutation } from "./hooks";
import { repository } from "./index";
import { bySortKey } from "@/lib/order";

/** "Day 3" for undo labels: the day's place in the trip. */
const dayNumber = (b: TripBundle, dayId: string) => bySortKey(b.days).findIndex((d) => d.id === dayId) + 1;
const planValues = (b: TripBundle, planId: string) => {
  const p = b.plans.find((x) => x.id === planId);
  return { label: p?.label ?? "", n: p ? dayNumber(b, p.dayId) : 0 };
};

/** Place items (in planner order) into a day plan at an index; one write for the batch. */
export function usePlaceItems(tripId: string) {
  const qc = useQueryClient();
  const m = useTripMutation<ItemUpdate[]>(
    tripId,
    (us) => repository().updateItems(tripId, us),
    applyItemUpdates,
    (us) => ({ key: "move", values: { count: us.length }, toast: true }),
  );
  type Opts = Parameters<typeof m.mutate>[1];
  const place = (ids: string[], target: Target, index: number, opts?: Opts) => {
    const b = qc.getQueryData<TripBundle>(keys.trip(tripId));
    if (!b || !ids.length) return;
    m.mutate(placeItems(b, inTripOrder(b, ids), target, index), opts);
  };
  return {
    ...m,
    place,
    /** to the end of a day plan */
    append: (ids: string[], target: Target, opts?: Opts) => place(ids, target, Number.MAX_SAFE_INTEGER, opts),
  };
}

/** Patch several items in one write (e.g. the Trip Log's category menu sets every instance). */
export function useUpdateItems(tripId: string) {
  return useTripMutation<ItemUpdate[]>(
    tripId,
    (us) => repository().updateItems(tripId, us),
    applyItemUpdates,
    (us, b) => ({ key: "edit", values: { name: b.items.find((i) => i.id === us[0]?.id)?.name ?? "" } }),
  );
}

export function useUpdateDay(tripId: string) {
  return useTripMutation<{ id: string; patch: DayPatch }>(
    tripId,
    (v) => repository().updateDay(tripId, v.id, v.patch),
    (b, v) => ({ ...b, days: b.days.map((d) => (d.id === v.id ? { ...d, ...v.patch } : d)) }),
    (v, b) => ({ key: "dayEdit", values: { n: dayNumber(b, v.id) } }),
  );
}

/** Two days trade plans: one write, one undo. */
export function useSwapDays(tripId: string) {
  const qc = useQueryClient();
  const bundle = () => qc.getQueryData<TripBundle>(keys.trip(tripId))!;
  const m = useTripMutation<DaySwap & { a: string; b: string }>(
    tripId,
    async (v) => void (await Promise.all([repository().updateItems(tripId, v.items), ...v.days.map((d) => repository().updateDay(tripId, d.id, d.patch))])),
    (b, v) => {
      const titles = new Map(v.days.map((d) => [d.id, d.patch]));
      return { ...applyItemUpdates(b, v.items), days: b.days.map((d) => ({ ...d, ...titles.get(d.id) })) };
    },
    (v, b) => ({ key: "daySwap", values: { a: planValues(b, v.a).n, b: planValues(b, v.b).n }, toast: true }),
  );
  return { ...m, swap: (a: string, b: string, opts?: Parameters<typeof m.mutate>[1]) => m.mutate({ ...swapPlans(bundle(), a, b), a, b }, opts) };
}

export function useAddPlan(tripId: string) {
  const qc = useQueryClient();
  const m = useTripMutation<DayPlan>(
    tripId,
    (p) => repository().addPlan(p),
    (b, p) => ({ ...b, plans: [...b.plans, p] }),
    (p, b) => ({ key: "planAdd", values: { label: p.label, n: dayNumber(b, p.dayId) } }),
  );
  return {
    ...m,
    /** returns the new plan's id at once */
    add(dayId: string, title = "") {
      const plan = buildPlan(qc.getQueryData<TripBundle>(keys.trip(tripId))!, dayId, crypto.randomUUID(), title);
      m.mutate(plan);
      return plan.id;
    },
  };
}

export function useUpdatePlan(tripId: string) {
  return useTripMutation<{ id: string; patch: PlanPatch }>(
    tripId,
    (v) => repository().updatePlan(tripId, v.id, v.patch),
    (b, v) => ({ ...b, plans: b.plans.map((p) => (p.id === v.id ? { ...p, ...v.patch } : p)) }),
    (v, b) => ({ key: "planRename", values: planValues(b, v.id) }),
  );
}

export function usePromotePlan(tripId: string) {
  return useTripMutation<string>(
    tripId,
    (id) => repository().promotePlan(tripId, id),
    (b, id) => ({ ...b, plans: promotePlan(b.plans, id) }),
    (id, b) => ({ key: "planPromote", values: planValues(b, id), toast: true }),
  );
}

export function useDeletePlan(tripId: string) {
  return useTripMutation<string>(
    tripId,
    (id) => repository().deletePlan(tripId, id),
    withoutPlan,
    (id, b) => ({ key: "planDelete", values: planValues(b, id), toast: true }),
  );
}
