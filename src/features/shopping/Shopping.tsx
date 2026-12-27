"use client";
/** The shopping list beside the 3D cart (M25). Tapping a thing opens its card: shops, price, deals, tax refund. */
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { NativeSelect } from "@/components/form";
import { Button } from "@/components/ui/button";
import { stillToBuy } from "@/domain/checklist-ops";
import { qtyOf } from "@/domain/packing";
import type { ChecklistItem } from "@/domain/types";
import { Money } from "@/features/budget/MoneyText";
import { AddBox } from "@/features/goods/AddBox";
import { Stepper } from "@/features/goods/Stepper";
import type { TripView } from "@/features/planner/derive";
import { usePlannerUi } from "@/features/planner/ui-store";
import { cn } from "@/lib/utils";
import { useCartUi, useShopping, type ShoppingApi } from "./use-shopping";

export function Shopping({ view }: { view: TripView }) {
  const t = useTranslations("cart");
  const tg = useTranslations("goods");
  const shop = useShopping(view.bundle);
  const { editable, lists, list, items } = shop;
  const left = items.filter((i) => !i.done);
  const bought = items.filter((i) => i.done);
  const sums = list ? [...stillToBuy(list)] : [];
  return (
    <div className="grid gap-5 px-[max(3vw,14px)] pt-5 pb-24" data-shopping>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {items.length > 0 && (
          <p className="num text-[17px] font-extrabold" data-bought>
            {t("bought", { done: bought.length, total: items.length })}
          </p>
        )}
        {sums.length > 0 && (
          <p className="text-[15px]">
            {t("left")}{" "}
            {sums.map(([currency, amount], i) => (
              <span key={currency}>
                {i > 0 && " + "}
                <Money amount={amount} currency={currency} className="font-extrabold" />
              </span>
            ))}
          </p>
        )}
        {lists.length > 1 && (
          <NativeSelect aria-label={tg("list")} value={list!.id} onChange={(e) => useCartUi.getState().set({ listId: e.target.value, open: null })} className="ml-auto max-w-56">
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </NativeSelect>
        )}
      </div>
      {editable && <AddBox label={t("add")} hint={t("addHint")} button={t("addButton")} onAdd={(x) => void shop.add(x)} />}
      {!editable && items.length === 0 && <p className="text-mute">{t("nothing")}</p>}
      {items.length > 0 && <Rows title={left.length ? t("toBuy") : t("allBought")} items={left} shop={shop} />}
      {bought.length > 0 && <Rows title={t("inBag")} items={bought} shop={shop} />}
    </div>
  );
}

function Rows({ title, items, shop }: { title: string; items: ChecklistItem[]; shop: ShoppingApi }) {
  const t = useTranslations("cart");
  const tg = useTranslations("goods");
  const open = useCartUi((s) => s.open);
  return (
    <section aria-label={title} className="panel-flat p-4">
      <h2 className="a2b-title text-[20px]">{title}</h2>
      <ul className="grid divide-y divide-line">
        {items.map((i) => (
          <li key={i.id} className="flex min-h-12 items-center gap-2 py-1" data-buy={i.text}>
            <input key={String(i.done)} type="checkbox" className="size-5 shrink-0 accent-[var(--action)]" defaultChecked={i.done} disabled={!shop.editable} aria-label={t("tick", { name: i.text })} onChange={(e) => shop.save(i, { done: e.target.checked })} />
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
              <button
                type="button"
                aria-pressed={open === i.id}
                className={cn("min-h-11 min-w-32 flex-1 rounded-lg px-1.5 text-left font-semibold hover:bg-pop hover:text-pop-ink", open === i.id && "bg-pop text-pop-ink", i.done && "line-through")}
                onClick={() => {
                  useCartUi.getState().set({ open: i.id });
                  usePlannerUi.getState().setMobileView("map");
                }}
              >
                <span className="sr-only">{t("open", { name: "" })}</span>
                {i.text}
                {i.shop && <span className="block text-[13px] font-medium opacity-80">{t("at", { shop: i.shop })}</span>}
              </button>
              {i.amount != null && i.currency && <Money amount={i.amount * qtyOf(i)} currency={i.currency} className="px-1.5 text-[14px]" />}
            </div>
            {shop.editable ? (
              <span className="flex shrink-0 items-center gap-1 sm:gap-2">
                <Stepper name={i.text} qty={qtyOf(i)} onChange={(n) => shop.count(i, n)} />
                <Button variant="ghost" size="icon" className="size-10" aria-label={tg("remove", { name: i.text })} onClick={() => shop.remove(i)}>
                  <Trash2 />
                </Button>
              </span>
            ) : (
              <span className="num font-extrabold">{qtyOf(i)}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
