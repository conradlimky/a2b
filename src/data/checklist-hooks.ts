"use client";
/** Checklist writes, optimistic like the rest of the planner. */
import { withChecklist, withChecklistItem, withoutChecklist, withoutChecklistItem, type ChecklistHead } from "@/domain/checklist-ops";
import type { ChecklistItem } from "@/domain/types";
import { repository } from ".";
import { useTripMutation } from "./hooks";

export const useSaveChecklist = (tripId: string) =>
  useTripMutation<ChecklistHead>(tripId, (c) => repository().saveChecklist(c), withChecklist);

export const useDeleteChecklist = (tripId: string) =>
  useTripMutation<string>(tripId, (id) => repository().deleteChecklist(tripId, id), withoutChecklist);

export const useSaveChecklistItem = (tripId: string) =>
  useTripMutation<{ checklistId: string; item: ChecklistItem }>(
    tripId,
    (v) => repository().saveChecklistItem(tripId, v.checklistId, v.item),
    withChecklistItem,
  );

export const useDeleteChecklistItem = (tripId: string) =>
  useTripMutation<string>(tripId, (id) => repository().deleteChecklistItem(tripId, id), withoutChecklistItem);
