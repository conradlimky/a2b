"use client";
/** The packing list on show, what's picked up and which compartment is open; and the writes. */
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { toast } from "sonner";
import { create } from "zustand";
import { useDeleteChecklistItem, useSaveChecklist, useSaveChecklistItem } from "@/data/checklist-hooks";
import { headOf } from "@/domain/checklist-ops";
import { packedInto, packingLists, parseCount, qtyOf, type Slot } from "@/domain/packing";
import type { ChecklistItem, TripBundle } from "@/domain/types";
import { canEdit, useRole } from "@/features/planner/role";
import { bySortKey, keyBetween } from "@/lib/order";

interface PackUi {
  listId: string | null;
  slot: Slot | null;
  held: string | null;
  set(x: Partial<Pick<PackUi, "listId" | "slot" | "held">>): void;
}
export const usePackUi = create<PackUi>((set) => ({ listId: null, slot: null, held: null, set: (x) => set(x) }));

export function usePacking(bundle: TripBundle) {
  const t = useTranslations("suitcase");
  const tp = useTranslations("packing");
  const editable = canEdit(useRole(bundle));
  const tripId = bundle.trip.id;
  const listId = usePackUi((s) => s.listId);
  const saveList = useSaveChecklist(tripId);
  const saveItem = useSaveChecklistItem(tripId);
  const del = useDeleteChecklistItem(tripId);
  const lists = useMemo(() => packingLists(bundle), [bundle]);
  const list = lists.find((l) => l.id === listId) ?? lists[0] ?? null;
  const items = useMemo(() => bySortKey(list?.items ?? []), [list]);
  const onError = (e: Error) => toast.error(e.message);
  const nameOf = (s: Slot) => list?.slotNames?.[s]?.trim() || t(`slots.${s}`);

  const save = (item: ChecklistItem) => list && saveItem.mutate({ checklistId: list.id, item }, { onError });
  return {
    editable,
    lists,
    list,
    items,
    nameOf,
    put: (item: ChecklistItem, slot: Slot | null) => save(packedInto(item, slot)),
    count: (item: ChecklistItem, by: number) => {
      const qty = Math.min(99, Math.max(1, qtyOf(item) + by));
      if (qty !== qtyOf(item)) save({ ...item, qty });
    },
    remove: (item: ChecklistItem) => del.mutate(item.id, { onError }),
    async add(text: string, slot: Slot | null) {
      if (!text.trim()) return;
      let id = list?.id;
      try {
        if (!id) {
          id = crypto.randomUUID();
          const after = bySortKey(bundle.checklists).at(-1)?.sortKey ?? null;
          await saveList.mutateAsync({ id, tripId, dayId: null, title: tp("listTitle"), kind: "packing", sortKey: keyBetween(after, null) });
        }
        const item: ChecklistItem = { id: crypto.randomUUID(), ...parseCount(text), done: false, assigneeId: null, amount: null, currency: null, sortKey: keyBetween(items.at(-1)?.sortKey ?? null, null) };
        saveItem.mutate({ checklistId: id, item: packedInto(item, slot) }, { onError });
      } catch (e) {
        onError(e as Error);
      }
    },
    rename(slot: Slot, name: string) {
      if (!list || name.trim() === (list.slotNames?.[slot] ?? "")) return;
      const slotNames = { ...list.slotNames, [slot]: name.trim().slice(0, 40) };
      if (!name.trim() || name.trim() === t(`slots.${slot}`)) delete slotNames[slot];
      saveList.mutate({ ...headOf(list), slotNames }, { onError });
    },
  };
}
export type PackingApi = ReturnType<typeof usePacking>;
