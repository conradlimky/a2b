"use client";
/** The shopping list beside the 3D cart (M25). Tapping a thing opens its card: shops, price, deals, tax refund. */
import { ExternalLink, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { NativeSelect } from "@/components/form";
import { NameInput, RenameButton } from "@/components/Rename";
import { SortableList, SortableRow } from "@/components/SortableList";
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
import { cleanLink } from "@/domain/product-link";
import { ProductImage } from "./ProductCard";
import { neededFor, type Need } from "./advice";
import { OwnPrice, OwnShop } from "./OwnFields";
import { useCartUi, useFromDay, useShopping, type ShoppingApi } from "./use-shopping";

export function Shopping({ view }: { view: TripView }) {
  const t = useTranslations("cart");
  const tg = useTranslations("goods");
  const shop = useShopping(view.bundle);
  const from = useFromDay(view);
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
      {editable && <AddBox label={t("add")} hint={t("addHint")} button={t("addButton")} max={2100} onAdd={(x) => void shop.add(x)} />}
      {!editable && items.length === 0 && <p className="text-mute">{t("nothing")}</p>}
      {items.length > 0 && <Rows title={left.length ? t("toBuy") : t("allBought")} items={left} shop={shop} forDay={(i) => neededFor(view.bundle, i.text, from)} />}
      {bought.length > 0 && <Rows title={t("inBag")} items={bought} shop={shop} currency={view.bundle.trip.currency} />}
    </div>
  );
}

/** wraps within the name's width, never widens it */
const small = "block w-0 min-w-full text-pretty text-[13px] font-medium opacity-80";

/** `currency` = these are bought: each has fields for what it cost and where */
function Rows({ title, items, shop, currency, forDay }: { title: string; items: ChecklistItem[]; shop: ShoppingApi; currency?: string; forDay?: (i: ChecklistItem) => Need | null }) {
  const t = useTranslations("cart");
  const tg = useTranslations("goods");
  const open = useCartUi((s) => s.open);
  const [naming, setNaming] = useState<string | null>(null);
  return (
    <section aria-label={title} className="panel-flat p-4">
      <h2 className="a2b-title text-[20px]">{title}</h2>
      <SortableList rows={items.map((i) => ({ id: i.id, name: i.text }))} onMove={shop.move} className="grid divide-y divide-line">
        {items.map((i) => {
          const need = forDay?.(i);
          const link = cleanLink(i.link);
          const price = i.amount != null && i.currency ? { amount: i.amount * qtyOf(i), currency: i.currency } : null;
          return (
          <SortableRow key={i.id} id={i.id} name={i.text} editable={shop.editable} className="flex min-h-12 items-center gap-1 py-1 sm:gap-2" data-buy={i.text}>
            <input key={String(i.done)} type="checkbox" className="size-5 shrink-0 accent-[var(--action)]" defaultChecked={i.done} disabled={!shop.editable} aria-label={t("tick", { name: i.text })} onChange={(e) => shop.save(i, { done: e.target.checked })} />
            {link && (
              <a href={link.url} target="_blank" rel="noreferrer noopener" aria-label={t("productPage", { name: i.text })} className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg sm:size-11 border border-line text-action hover:border-edge">
                <ProductImage key={link.image} src={link.image} className="size-full object-cover" instead={<ExternalLink aria-hidden className="size-5" />} />
              </a>
            )}
            {/* a long name takes the whole line, with the buttons under it */}
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1 sm:gap-x-2">
              {naming === i.id ? (
                <NameInput name={i.text} onSave={(text) => shop.save(i, { text })} onClose={() => setNaming(null)} className="min-w-[min(100%,8rem)] flex-1" />
              ) : (
              <button
                type="button"
                aria-pressed={open === i.id}
                className={cn("min-h-11 max-w-full flex-[1_1_auto] rounded-lg px-1 text-left sm:px-1.5 font-semibold [overflow-wrap:anywhere] hover:bg-pop hover:text-pop-ink", open === i.id && "bg-pop text-pop-ink", i.done && "line-through")}
                onClick={() => {
                  useCartUi.getState().set({ open: i.id });
                  usePlannerUi.getState().setMobileView("map");
                }}
              >
                <span className="sr-only">{t("open", { name: "" })}</span>
                {i.text}
                {/* on a phone the price is here and the stop only read out, so the buttons fit beside it */}
                {(need || price) && (
                  <span className={cn(small, !need && "sm:hidden")} data-for={need ? "" : undefined}>
                    {price && <span className="sm:hidden"><Money {...price} focusable={false} />{need && " · "}</span>}
                    {need && t.rich("forStop", { name: need.stop, n: need.day, stop: (x) => <span className="max-sm:sr-only">{x}</span> })}
                  </span>
                )}
                {i.shop && !(currency && shop.editable) && <span className={small}>{t("at", { shop: i.shop })}</span>}
              </button>
              )}
              <span className="ml-auto flex shrink-0 items-center">
                {price && <Money {...price} className="px-1.5 text-[14px] max-sm:hidden" />}
                {shop.editable ? (
                  <>
                    <Stepper name={i.text} qty={qtyOf(i)} onChange={(n) => shop.count(i, n)} />
                    <RenameButton name={i.text} onClick={() => setNaming(i.id)} />
                    <Button variant="ghost" size="icon" className="size-10" aria-label={tg("remove", { name: i.text })} onClick={() => shop.remove(i)}>
                      <Trash2 />
                    </Button>
                  </>
                ) : (
                  <span className="num font-extrabold">{qtyOf(i)}</span>
                )}
              </span>
              {currency && shop.editable && (
                <div className="flex w-full flex-wrap gap-x-4 gap-y-1.5 px-1 pb-2 sm:px-1.5">
                  <OwnPrice item={i} label={t("paid")} of={i.text} fallback={currency} onSave={(amount, currency) => shop.save(i, { amount, currency })} />
                  <div className="min-w-[min(100%,14rem)] flex-1">
                    <OwnShop item={i} label={t("boughtAt")} of={i.text} onSave={(name) => shop.save(i, { shop: name })} />
                  </div>
                </div>
              )}
            </div>
          </SortableRow>
          );
        })}
      </SortableList>
    </section>
  );
}
