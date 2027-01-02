"use client";
/** The shopping list on show, the thing that's open, and the writes. */
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { create } from "zustand";
import { parsePriced } from "@/domain/checklist-ops";
import { parseCount, shoppingLists } from "@/domain/packing";
import { siteOf, splitLink } from "@/domain/product-link";
import { liveIndex } from "@/domain/today";
import type { TripBundle } from "@/domain/types";
import { useGoodsList } from "@/features/goods/use-goods-list";
import type { TripView } from "@/features/planner/derive";
import { usePlannerUi } from "@/features/planner/ui-store";
import { useNow } from "@/features/today/use-now";
import { providers } from "@/providers/registry";

interface CartUi {
  listId: string | null;
  open: string | null;
  /** the open card was opened from the list, which a phone goes back to */
  fromList: boolean;
  /** the thing just named, whose product pages are suggested under it on the list */
  named: string | null;
  set(x: Partial<Pick<CartUi, "listId" | "open" | "named">>): void;
  edit(id: string): void;
  close(): void;
}
export const useCartUi = create<CartUi>((set, get) => ({
  listId: null,
  open: null,
  fromList: false,
  named: null,
  set: (x) => set({ ...x, fromList: false }),
  edit: (id) => {
    set({ open: id, fromList: true });
    usePlannerUi.getState().setMobileView("map");
  },
  close: () => {
    if (get().fromList) usePlannerUi.getState().setMobileView("plan");
    set({ open: null, fromList: false });
  },
}));

export function useShopping(bundle: TripBundle) {
  const t = useTranslations("cart");
  const listId = useCartUi((s) => s.listId);
  const goods = useGoodsList(bundle, shoppingLists, listId, { title: t("listTitle"), kind: "shopping" });
  return {
    ...goods,
    /** "2 Sheet masks, 3000", or a product link with or without a name */
    async add(typed: string) {
      const link = splitLink(typed);
      const said = (text: string) => {
        const { text: name, amount, currency } = parsePriced(text.slice(0, 120), bundle.trip.currency);
        return { ...parseCount(name), amount, currency };
      };
      if (!link) {
        const named = await goods.addItem(said(typed));
        if (named) useCartUi.setState({ named });
        return;
      }
      const wait = toast.loading(t("reading"));
      const found = await providers().preview.read(link.url);
      if (found) toast.dismiss(wait);
      else toast(t("noPreview", { site: siteOf(link.url) }), { id: wait });
      // a page's title is only a name: "2 Pack, 3000" there is no count or price of yours
      const what = link.text ? said(link.text) : { text: (found?.title ?? siteOf(link.url)).slice(0, 120) };
      await goods.addItem({ ...what, link: { url: link.url, title: found?.title ?? null, image: found?.image ?? null } });
    },
  };
}
/** the day shopping can still start from: today while travelling, else the first */
export const useFromDay = (view: TripView) => (liveIndex(view.days, useNow()) ?? 0) + 1;

export type ShoppingApi = ReturnType<typeof useShopping>;
