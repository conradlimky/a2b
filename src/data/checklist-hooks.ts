"use client";
/** Checklist writes, optimistic like the rest of the planner. */
import { withChecklist, withChecklistItem, withoutChecklistItem, type ChecklistHead } from "@/domain/checklist-ops";
import type { ChecklistItem } from "@/domain/types";
import { repository } from ".";
import { useTripMutation } from "./hooks";

export const useSaveChecklist = (tripId: string) =>
  useTripMutation<ChecklistHead>(tripId, (c) => repository().saveChecklist(c), withChecklist);

export const useSaveChecklistItem = (tripId: string) =>
  useTripMutation<{ checklistId: string; item: ChecklistItem }>(
    tripId,
    (v) => repository().saveChecklistItem(tripId, v.checklistId, v.item),
    withChecklistItem,
  );

export const useDeleteChecklistItem = (tripId: string) =>
  useTripMutation<string>(tripId, (id) => repository().deleteChecklistItem(tripId, id), withoutChecklistItem, (id, b) => ({
    key: "delete",
    values: { name: b.checklists.flatMap((c) => c.items).find((i) => i.id === id)?.text ?? "" },
    toast: true,
  }));

/** Everything on a list at once, as one step to undo. */
export const useRepack = (tripId: string) =>
  useTripMutation<{ checklistId: string; items: ChecklistItem[] }>(
    tripId,
    async (v) => void (await Promise.all(v.items.map((i) => repository().saveChecklistItem(tripId, v.checklistId, i)))),
    (b, v) => v.items.reduce((x, item) => withChecklistItem(x, { checklistId: v.checklistId, item }), b),
    (v) => ({ key: "repack", values: { count: v.items.length }, toast: true }),
  );
