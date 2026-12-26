"use client";
/** The packing list on show, what's picked up and which compartment is open; and the writes. */
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { create } from "zustand";
import { packedInto, packingLists, parseCount, type Slot } from "@/domain/packing";
import type { ChecklistItem, TripBundle } from "@/domain/types";
import { useGoodsList } from "@/features/goods/use-goods-list";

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
  const listId = usePackUi((s) => s.listId);
  const lists = useMemo(() => packingLists(bundle), [bundle]);
  const goods = useGoodsList(bundle, lists, listId, { title: tp("listTitle"), kind: "packing" });
  const names = goods.list?.slotNames;
  return {
    ...goods,
    nameOf: (s: Slot) => names?.[s]?.trim() || t(`slots.${s}`),
    put: (item: ChecklistItem, slot: Slot | null) => goods.save(item, packedInto(slot)),
    add: (text: string, slot: Slot | null) => goods.addItem({ ...parseCount(text), done: slot != null, slot }),
    rename(slot: Slot, name: string) {
      if (name.trim() === (names?.[slot] ?? "")) return;
      const slotNames = { ...names, [slot]: name.trim().slice(0, 40) };
      if (!name.trim() || name.trim() === t(`slots.${slot}`)) delete slotNames[slot];
      goods.saveHead({ slotNames });
    },
  };
}
export type PackingApi = ReturnType<typeof usePacking>;
