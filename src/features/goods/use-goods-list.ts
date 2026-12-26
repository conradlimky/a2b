"use client";
/** Shared by the suitcase and the cart: the list on show and its writes; the first thing added starts a list if there is none. */
import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import { useDeleteChecklistItem, useSaveChecklist, useSaveChecklistItem } from "@/data/checklist-hooks";
import { keys } from "@/data/hooks";
import { headOf, type ChecklistHead } from "@/domain/checklist-ops";
import { qtyOf } from "@/domain/packing";
import type { Checklist, ChecklistItem, TripBundle } from "@/domain/types";
import { canEdit, useRole } from "@/features/planner/role";
import { bySortKey, keyBetween } from "@/lib/order";

export function useGoodsList(bundle: TripBundle, lists: Checklist[], listId: string | null, fresh: { title: string; kind: Checklist["kind"] }) {
  const editable = canEdit(useRole(bundle));
  const tripId = bundle.trip.id;
  const qc = useQueryClient();
  const saveList = useSaveChecklist(tripId);
  const saveItem = useSaveChecklistItem(tripId);
  const del = useDeleteChecklistItem(tripId);
  const list = lists.find((l) => l.id === listId) ?? lists[0] ?? null;
  const items = useMemo(() => bySortKey(list?.items ?? []), [list]);
  const onError = (e: Error) => toast.error(e.message);
  // the newest copy, not the one on screen: two quick edits can both come before the page redraws
  const latest = (item: ChecklistItem) =>
    qc.getQueryData<TripBundle>(keys.trip(tripId))?.checklists.flatMap((l) => l.items).find((i) => i.id === item.id) ?? item;
  const save = (item: ChecklistItem, change: Partial<ChecklistItem>) =>
    list && saveItem.mutate({ checklistId: list.id, item: { ...latest(item), ...change } }, { onError });
  return {
    editable,
    lists,
    list,
    items,
    save,
    count(item: ChecklistItem, by: number) {
      const had = qtyOf(latest(item));
      const qty = Math.min(99, Math.max(1, had + by));
      if (qty !== had) save(item, { qty });
    },
    remove: (item: ChecklistItem) => del.mutate(item.id, { onError }),
    async addItem(fields: Partial<ChecklistItem> & { text: string }) {
      if (!fields.text.trim()) return;
      try {
        let id = list?.id;
        if (!id) {
          id = crypto.randomUUID();
          const after = bySortKey(bundle.checklists).at(-1)?.sortKey ?? null;
          await saveList.mutateAsync({ id, tripId, dayId: null, ...fresh, sortKey: keyBetween(after, null) });
        }
        const item: ChecklistItem = { id: crypto.randomUUID(), done: false, assigneeId: null, amount: null, currency: null, sortKey: keyBetween(items.at(-1)?.sortKey ?? null, null), ...fields };
        saveItem.mutate({ checklistId: id, item }, { onError });
      } catch (e) {
        onError(e as Error);
      }
    },
    saveHead: (change: Partial<ChecklistHead>) => list && saveList.mutate({ ...headOf(list), ...change }, { onError }),
  };
}
