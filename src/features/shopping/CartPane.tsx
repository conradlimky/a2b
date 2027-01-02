"use client";
/** The 3D shopping cart (M25); without 3D, its things are a grid of the same buttons. */
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { groundStyle, SECTION } from "@/design/places";
import { qtyOf } from "@/domain/packing";
import type { TripView } from "@/features/planner/derive";
import { cn } from "@/lib/utils";
import { useStage } from "@/three/useStage";
import { buildCart, type CartScene } from "./cartScene";
import { ItemCard } from "./ItemCard";
import { useCartUi, useShopping } from "./use-shopping";

export function CartPane({ view }: { view: TripView }) {
  const t = useTranslations("cart");
  const shop = useShopping(view.bundle);
  const open = useCartUi((s) => s.open);
  const { set } = useCartUi.getState();
  const box = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [hot, setHot] = useState<string | null>(null);
  const [sheet, setSheet] = useState(0);
  const tripId = view.bundle.trip.id;
  const { stage, scene, failed } = useStage<CartScene>(box, buildCart, tripId);
  const item = shop.items.find((i) => i.id === open) ?? null;
  const over = shop.items.find((i) => i.id === hot) ?? null;
  const things = useMemo(() => shop.items.map((i) => ({ id: i.id, text: i.text, qty: qtyOf(i), done: i.done })), [shop.items]);

  useEffect(() => () => set({ open: null }), [set, tripId]);
  useEffect(() => scene?.show(things), [scene, things]);
  useEffect(() => scene?.open(item?.id ?? null), [scene, item?.id]);
  useEffect(() => scene?.hover(hot), [scene, hot]);
  useEffect(() => scene?.setFree(16, item ? sheet + 24 : innerWidth < 900 ? 76 : 16), [scene, item, sheet]);
  useEffect(() => (scene && stage && tip.current ? stage.pin(tip.current, scene.tip) : undefined), [scene, stage]);

  return (
    <section aria-label={t("label")} className="ground printed absolute inset-0 overflow-hidden" style={groundStyle(SECTION.shopping)} data-cart-scene={scene ? "ready" : failed ? "flat" : "loading"}>
      {failed ? (
        <ul className="absolute inset-0 grid auto-rows-min grid-cols-2 gap-3 overflow-y-auto p-4 pb-40 min-[1200px]:grid-cols-3">
          {shop.items.map((i) => (
            <li key={i.id} className="grid">
              <button type="button" data-cart-item={i.text} aria-pressed={open === i.id} onClick={() => (open === i.id ? useCartUi.getState().close() : set({ open: i.id }))} className={cn("panel min-h-20 p-3 text-left font-extrabold hover:bg-pop hover:text-pop-ink", open === i.id && "bg-pop text-pop-ink", i.done && "line-through")}>
                {i.text} {qtyOf(i) > 1 && <span className="num opacity-75">{qtyOf(i)}</span>}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <div
            ref={box}
            className={cn("absolute inset-0", hot && "cursor-pointer")}
            onPointerMove={(e) => scene && setHot(scene.at(e))}
            onPointerLeave={() => setHot(null)}
            onClick={(e) => {
              const id = scene?.at(e) ?? null;
              if (id && id !== open) set({ open: id });
              else useCartUi.getState().close();
              setHot(null);
            }}
          />
          <div ref={tip} aria-hidden className={cn("pointer-events-none absolute top-0 left-0", !over && "invisible")}>
            <span className="case-label case-label-hot !px-3 text-[14px] font-extrabold whitespace-nowrap">{over?.text}</span>
          </div>
        </>
      )}
      {item && <ItemCard key={item.id} view={view} shop={shop} item={item} onHeight={setSheet} />}
    </section>
  );
}
