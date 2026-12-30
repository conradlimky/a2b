"use client";
/** Where to buy one thing, what it costs, deals, and the tax refund. */
import { useQuery } from "@tanstack/react-query";
import { Check, MapPin, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { TextInput } from "@/components/form";
import { countryOfTrip } from "@/country-guides";
import { NameInput, RenameButton } from "@/components/Rename";
import { Button } from "@/components/ui/button";
import { parseAmount } from "@/domain/budget";
import { qtyOf } from "@/domain/packing";
import type { ChecklistItem } from "@/domain/types";
import { Money } from "@/features/budget/MoneyText";
import { Stepper } from "@/features/goods/Stepper";
import type { TripView } from "@/features/planner/derive";
import { fmtKm } from "@/lib/display";
import { cn } from "@/lib/utils";
import { mapAppFor } from "@/providers/directions";
import { providers } from "@/providers/registry";
import { neededFor, onTheWay } from "./advice";
import { ProductCard } from "./ProductCard";
import { shopStops } from "./stops";
import { useCartUi, useFromDay, type ShoppingApi } from "./use-shopping";

const MapLink = ({ href, label }: { href: string; label: string }) => (
  <a href={href} target="_blank" rel="noreferrer" aria-label={label} className="grid size-10 shrink-0 place-items-center rounded-full text-action hover:bg-pop hover:text-pop-ink">
    <MapPin aria-hidden className="size-5" />
  </a>
);

export function ItemCard({ view, shop, item, onHeight }: { view: TripView; shop: ShoppingApi; item: ChecklistItem; onHeight: (px: number) => void }) {
  const t = useTranslations("cart");
  const tg = useTranslations("goods");
  const { trip } = view.bundle;
  const country = countryOfTrip(trip);
  const { data: tip } = useQuery({ queryKey: ["shopping", country, item.text], queryFn: () => providers().shopping.tip({ text: item.text, country }), staleTime: Infinity });
  const refund = providers().shopping.refund(country);
  const maps = providers().directions(mapAppFor(country));
  const from = useFromDay(view);
  const need = item.done ? null : neededFor(view.bundle, item.text, from);
  // to have it in time: a day before, or on the day itself if that's today
  const until = need ? Math.max(from, need.day - 1) : view.days.length;
  const way = onTheWay(view.bundle, tip?.shops ?? [], providers().shopping.branches, from, until);
  const stops = shopStops(view.bundle, tip?.shops ?? [], { from, until, only: way.length > 0 });
  const hire = need?.hire ? providers().shopping.hire(need.stop) : null;
  const [naming, setNaming] = useState(false);
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!el.current) return;
    const ro = new ResizeObserver(() => onHeight(el.current?.offsetHeight ?? 0));
    ro.observe(el.current);
    return () => ro.disconnect();
  }, [onHeight]);
  const product = <ProductCard item={item} editable={shop.editable} onSave={(link) => shop.save(item, { link })} />;
  const choose = (name: string) => shop.save(item, { shop: item.shop === name ? null : name });
  const goods = tip && (tip.shops.length > 0 || tip.price);

  const row = (name: string, href: string, note?: string) => (
    <li key={name + (note ?? "")} className="flex min-h-11 items-center gap-1.5">
      <span className="min-w-0 flex-1 font-semibold">
        {name}
        {note && <span className="ml-2 text-[13px] text-mute">{note}</span>}
      </span>
      {shop.editable && (
        <button type="button" aria-pressed={item.shop === name} aria-label={`${item.shop === name ? t("chosen") : t("choose")}: ${name}`} onClick={() => choose(name)} className={cn("grid size-10 place-items-center rounded-full border-2 border-line hover:bg-pop hover:text-pop-ink", item.shop === name && "border-edge bg-pop text-pop-ink")}>
          {item.shop === name && <Check aria-hidden className="size-4" />}
        </button>
      )}
      <MapLink href={href} label={t("mapOf", { name })} />
    </li>
  );

  return (
    <div ref={el} role="group" aria-label={item.text} data-item-card className="panel absolute inset-x-3 bottom-20 mx-auto grid max-h-[62%] max-w-[480px] grid-rows-[auto_minmax(0,1fr)_auto] gap-1 p-3 min-[900px]:bottom-4">
      <div className="flex items-center gap-1 pl-2">
        {naming ? (
          <NameInput name={item.text} onSave={(text) => shop.save(item, { text })} onClose={() => setNaming(false)} className="flex-1" />
        ) : (
          <h2 className="a2b-title min-w-0 flex-1 text-[20px] [overflow-wrap:anywhere]">{item.text}</h2>
        )}
        {shop.editable && !naming && <RenameButton name={item.text} onClick={() => setNaming(true)} />}
        {shop.editable && <Stepper name={item.text} qty={qtyOf(item)} onChange={(n) => shop.count(item, n)} />}
        {shop.editable && (
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label={tg("remove", { name: item.text })}
            onClick={() => {
              shop.remove(item);
              useCartUi.getState().set({ open: null });
            }}
          >
            <Trash2 />
          </Button>
        )}
        <button type="button" className="grid size-10 place-items-center rounded-full hover:bg-pop hover:text-pop-ink" aria-label={t("close")} onClick={() => useCartUi.getState().set({ open: null })}>
          <X aria-hidden className="size-5" />
        </button>
      </div>
      <div className="grid auto-rows-min gap-3 overflow-y-auto px-2 pb-1" tabIndex={0} role="region" aria-label={t("open", { name: item.text })}>
        {item.link && product}
        {need && (
          <div data-need>
            <h3 className="text-[13px] font-bold text-mute">{t("for")}</h3>
            <p className="font-semibold">
              {need.stop} <span className="ml-1 text-[13px] text-mute">{t("needDay", { n: need.day, more: need.days - 1 })}</span>
            </p>
          </div>
        )}
        {need?.hire && (
          <div data-hire>
            <h3 className="text-[13px] font-bold text-mute">{t("hire")}</h3>
            {hire?.price && (
              <p>
                <Money amount={hire.price.amount} currency={hire.price.currency} className="text-[19px] font-extrabold" /> {hire.price.per}
              </p>
            )}
            {hire ? <ul className="grid list-disc gap-1 pl-4">{hire.notes.map((n) => <li key={n}>{n}</li>)}</ul> : <p>{t("hireThere")}</p>}
          </div>
        )}
        {way.length > 0 && (
          <div>
            <h3 className="text-[13px] font-bold text-mute">{t("onTheWay")}</h3>
            <ul data-on-the-way>
              {way.map((w) => {
                const near = t("nearStop", { km: fmtKm(w.km * 1000), stop: w.stop.name, n: w.stop.day });
                return (
                  <li key={w.shop.name} className="flex min-h-11 items-center gap-1.5">
                    <span className="min-w-0 flex-1 font-semibold">
                      {w.shop.name} <span className="ml-1 text-[13px] text-mute">{near}</span>
                    </span>
                    <MapLink href={maps.placeUrl({ name: w.shop.local ?? w.shop.name, lat: w.lat, lng: w.lng })} label={t("mapOf", { name: `${w.shop.name}, ${near}` })} />
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {tip?.price && (
          <p data-price>
            <span className="block text-[13px] font-bold text-mute">{t("price")}</span>
            <span className="text-[19px] font-extrabold">
              <Money amount={tip.price.low} currency={tip.price.currency} /> – <Money amount={tip.price.high} currency={tip.price.currency} />
            </span>{" "}
            {tip.price.per}
          </p>
        )}
        {shop.editable && <OwnPrice key={item.id} item={item} fallback={trip.currency} onSave={(amount, currency) => shop.save(item, { amount, currency })} />}
        {!item.link && product}
        {stops.length > 0 && (
          <div>
            <h3 className="text-[13px] font-bold text-mute">{t("onPlan")}</h3>
            <ul data-plan-stops>{stops.map((s) => row(s.name, maps.placeUrl(s), t("onDay", { n: s.day })))}</ul>
          </div>
        )}
        {goods ? (
          <div>
            <h3 className="text-[13px] font-bold text-mute">{t("where")}</h3>
            <ul data-shops>{tip.shops.map((s) => row(s.name, maps.searchUrl(maps.id === "google" ? s.name : (s.local ?? s.name))))}</ul>
          </div>
        ) : (
          tip && (
            <a href={maps.searchUrl(item.text)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-action hover:underline">
              <MapPin aria-hidden className="size-5" /> {t("nearby")}
            </a>
          )
        )}
        {tip && tip.deals.length > 0 && (
          <div data-deals>
            <h3 className="text-[13px] font-bold text-mute">{t("deals")}</h3>
            <ul className="grid list-disc gap-1 pl-4">{tip.deals.map((d) => <li key={d}>{d}</li>)}</ul>
          </div>
        )}
        {goods && refund && (
          <div data-refund>
            <h3 className="text-[13px] font-bold text-mute">{t("refund")}</h3>
            <ul className="grid list-disc gap-1 pl-4">
              {refund.min != null && refund.currency && <li className="font-semibold">{t.rich("refundFrom", { amount: () => <Money amount={refund.min!} currency={refund.currency!} /> })}</li>}
              {refund.how.map((h) => <li key={h}>{h}</li>)}
            </ul>
          </div>
        )}
      </div>
      {shop.editable && (
        <Button
          className="h-11"
          variant={item.done ? "outline" : "default"}
          onClick={() => {
            shop.save(item, { done: !item.done });
            useCartUi.getState().set({ open: null });
          }}
        >
          {t(item.done ? "markNot" : "markBought")}
        </Button>
      )}
    </div>
  );
}

function OwnPrice({ item, fallback, onSave }: { item: ChecklistItem; fallback: string; onSave: (amount: number | null, currency: string | null) => void }) {
  const t = useTranslations("cart");
  // only what's typed here; untouched, the field follows the saved price
  const [typed, setTyped] = useState<string | null>(null);
  const currency = item.currency ?? fallback;
  const commit = () => {
    if (typed == null) return;
    setTyped(null);
    const n = typed.trim() === "" ? null : parseAmount(typed);
    if (n != null && !(n >= 0 && Number.isFinite(n))) return;
    if (n !== item.amount) onSave(n, n == null ? null : currency);
  };
  return (
    <label className="flex items-center gap-2 text-[14px] font-semibold">
      <span className="flex-1">{t("yourPrice")}</span>
      <TextInput inputMode="decimal" value={typed ?? item.amount ?? ""} onChange={(e) => setTyped(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="w-28 text-right" />
      <span className="num text-mute">{currency}</span>
    </label>
  );
}
