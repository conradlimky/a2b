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
  withoutPlan,
  type DayPatch,
  type ItemUpdate,
  type PlanPatch,
} from "@/domain/plan-ops";
import type { DayPlan, TripBundle } from "@/domain/types";
import { keys, useTripMutation } from "./hooks";
import { repository } from "./index";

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
  );
}

export function useAddPlan(tripId: string) {
  const qc = useQueryClient();
  const m = useTripMutation<DayPlan>(
    tripId,
    (p) => repository().addPlan(p),
    (b, p) => ({ ...b, plans: [...b.plans, p] }),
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
  );
}

export function usePromotePlan(tripId: string) {
  return useTripMutation<string>(
    tripId,
    (id) => repository().promotePlan(tripId, id),
    (b, id) => ({ ...b, plans: promotePlan(b.plans, id) }),
  );
}

export function useDeletePlan(tripId: string) {
  return useTripMutation<string>(
    tripId,
    (id) => repository().deletePlan(tripId, id),
    withoutPlan,
  );
}
