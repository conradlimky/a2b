"use client";
/** "Running late" and the row menu's time shifts: one undoable write for the moved stops (D86). */
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useTripMutation } from "@/data/hooks";
import { repository } from "@/data";
import { applyItemUpdates, type ItemUpdate } from "@/domain/plan-ops";
import { pushLater, type PushResult } from "@/domain/today";
import type { Item } from "@/domain/types";

export function usePushTimes(tripId: string) {
  const t = useTranslations("today");
  const m = useTripMutation<{ updates: ItemUpdate[]; minutes: number }>(
    tripId,
    (v) => repository().updateItems(tripId, v.updates),
    (b, v) => applyItemUpdates(b, v.updates),
    (v) => ({ key: "shift", values: { count: v.updates.length, minutes: v.minutes }, toast: true }),
  );
  /** `items` = the plan's stops in order; returns the result so callers can say what moved */
  return (items: Item[], anchorId: string, minutes: number): PushResult => {
    const r = pushLater(items, anchorId, minutes);
    if (!r.ok) toast.error(t(`push.${r.reason}`));
    else m.mutate({ updates: r.updates, minutes }, { onError: (e) => toast.error(e.message) });
    return r;
  };
}

