"use client";
/** The shopping list on show, the thing that's open, and the writes. */
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { create } from "zustand";
import { parsePriced } from "@/domain/checklist-ops";
import { parseCount, shoppingLists } from "@/domain/packing";
import type { TripBundle } from "@/domain/types";
import { useGoodsList } from "@/features/goods/use-goods-list";

interface CartUi {
  listId: string | null;
  open: string | null;
  set(x: Partial<Pick<CartUi, "listId" | "open">>): void;
}
export const useCartUi = create<CartUi>((set) => ({ listId: null, open: null, set: (x) => set(x) }));

export function useShopping(bundle: TripBundle) {
  const t = useTranslations("cart");
  const listId = useCartUi((s) => s.listId);
  const lists = useMemo(() => shoppingLists(bundle), [bundle]);
  const goods = useGoodsList(bundle, lists, listId, { title: t("listTitle"), kind: "shopping" });
  return {
    ...goods,
    /** "2 Sheet masks, 3000" */
    add(text: string) {
      const { text: name, amount, currency } = parsePriced(text, bundle.trip.currency);
      return goods.addItem({ ...parseCount(name), amount, currency });
    },
  };
}
export type ShoppingApi = ReturnType<typeof useShopping>;
