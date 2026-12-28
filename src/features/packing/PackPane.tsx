"use client";
/**
 * The packed suitcase in 3D (M24). Tap a compartment to look inside and add to it; tap or drag a
 * thing, then a compartment, to pack it. Without 3D the compartments are a grid of the same buttons.
 */
import { PackageMinus, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { NameInput, RenameButton } from "@/components/Rename";
import { SortableList, SortableRow } from "@/components/SortableList";
import { Button } from "@/components/ui/button";
import { groundStyle, SECTION } from "@/design/places";
import { contents, qtyOf, SLOTS, slotOf, type Slot } from "@/domain/packing";
import type { TripBundle } from "@/domain/types";
import { AddBox } from "@/features/goods/AddBox";
import { Stepper } from "@/features/goods/Stepper";
import { cn } from "@/lib/utils";
import { useStage } from "@/three/useStage";
import { buildPack, type PackScene } from "./packScene";
import { usePacking, usePackUi, type PackingApi } from "./use-packing";

export function PackPane({ bundle }: { bundle: TripBundle }) {
  const t = useTranslations("suitcase");
  const pack = usePacking(bundle);
  const box = useRef<HTMLDivElement>(null);
  const { slot, held } = usePackUi();
  const { set } = usePackUi.getState();
  const [hot, setHot] = useState<Slot | null>(null);
  const tripId = bundle.trip.id;
  const { stage, scene, failed } = useStage<PackScene>(box, buildPack(tripId), tripId);
  const by = useMemo(() => contents(pack.items), [pack.items]);
  const heldItem = pack.items.find((i) => i.id === held) ?? null;
  const things = useMemo(() => pack.items.map((i) => ({ id: i.id, text: i.text, qty: qtyOf(i), slot: slotOf(i) })), [pack.items]);
  const [sheet, setSheet] = useState(0);
  const labels = useRef(new Map<Slot, HTMLElement>());

  useEffect(() => () => set({ slot: null, held: null }), [set, tripId]);
  useEffect(() => scene?.show(things), [scene, things]);
  useEffect(() => scene?.open(slot), [scene, slot]);
  useEffect(() => scene?.hold(heldItem?.id ?? null), [scene, heldItem?.id]);
  useEffect(() => scene?.hover(hot), [scene, hot]);
  useEffect(() => scene?.setFree(16, slot ? sheet + 24 : innerWidth < 900 ? 76 : 16), [scene, slot, sheet]);
  useEffect(() => {
    if (!scene || !stage) return;
    const off = SLOTS.map((s) => labels.current.get(s)).map((el, i) => el && stage.pin(el, scene.label(SLOTS[i])));
    return () => off.forEach((f) => f?.());
  }, [scene, stage]);

  const press = (s: Slot) => {
    if (heldItem) {
      pack.put(heldItem, s);
      set({ held: null });
    } else set({ slot: slot === s ? null : s });
  };
  const grab = useRef<{ x: number; y: number; thing: string | null; moved: boolean } | null>(null);

  const button = (s: Slot, flat: boolean) => {
    const n = by.get(s)!.reduce((sum, i) => sum + qtyOf(i), 0);
    const name = pack.nameOf(s);
    return (
      <button
        type="button"
        data-slot={s}
        aria-pressed={slot === s}
        onClick={() => press(s)}
        onPointerEnter={() => setHot(s)}
        onPointerLeave={() => setHot(null)}
        onFocus={() => setHot(s)}
        onBlur={() => setHot(null)}
        className={cn(flat ? "panel grid min-h-24 content-start gap-1 p-3 text-left hover:bg-pop hover:text-pop-ink" : "case-label pointer-events-auto inline-flex min-h-9 items-center gap-1.5 !px-2.5 text-[13.5px]", (heldItem || slot === s || hot === s) && (flat ? "bg-pop text-pop-ink" : "case-label-hot"))}
      >
        <span className={cn("font-extrabold", !flat && "@min-[420px]:@max-[700px]:max-w-[76px] truncate")}>
          {heldItem && <span className="sr-only">{t("putHere", { name: heldItem.text })}: </span>}
          {name}
        </span>
        {n > 0 && <span className="num font-extrabold opacity-75">{n}</span>}
        {flat && <span className="text-[13px]">{by.get(s)!.map((i) => i.text).join(", ")}</span>}
      </button>
    );
  };

  return (
    <section aria-label={t("label")} className="ground printed @container absolute inset-0 overflow-hidden" style={groundStyle(SECTION.packing)} data-pack-scene={scene ? "ready" : failed ? "flat" : "loading"}>
      {!failed && (
        <div
          ref={box}
          className={cn("absolute inset-0 touch-none", (hot || held) && "cursor-pointer")}
          onPointerDown={(e) => {
            if (!scene) return;
            const hit = scene.at(e);
            const thing = pack.editable && hit.thing && (!hit.slot || hit.slot === slot || !"ABCD".includes(hit.slot)) ? hit.thing : null;
            grab.current = { x: e.clientX, y: e.clientY, thing, moved: false };
            if (thing) e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!scene) return;
            const g = grab.current;
            if (g?.thing && (g.moved || Math.hypot(e.clientX - g.x, e.clientY - g.y) > 7)) {
              if (!g.moved) {
                g.moved = true;
                set({ held: g.thing });
              }
              scene.drag(e);
            }
            const over = scene.at(e).slot;
            if (over !== hot) setHot(over);
          }}
          onPointerUp={(e) => {
            const g = grab.current;
            grab.current = null;
            if (!scene || !g) return;
            const hit = scene.at(e);
            if (g.moved && g.thing) {
              const item = pack.items.find((i) => i.id === g.thing);
              if (item && hit.slot !== slotOf(item)) pack.put(item, hit.slot);
              set({ held: null });
            } else if (heldItem && hit.slot) press(hit.slot);
            else if (g.thing) set({ held: held === g.thing ? null : g.thing });
            else if (hit.slot) press(hit.slot);
            else set({ slot: null, held: null });
          }}
          onPointerCancel={() => {
            grab.current = null;
            set({ held: null });
          }}
          onPointerLeave={() => setHot(null)}
        />
      )}
      <ul className={failed ? "absolute inset-0 grid auto-rows-min grid-cols-2 gap-3 overflow-y-auto p-4 pb-40 min-[1200px]:grid-cols-3" : "contents"}>
        {SLOTS.map((s) => (
          <li key={s} className={failed ? "grid" : cn("pointer-events-none absolute top-0 left-0 w-0", (!scene || (slot && slot !== s)) && "invisible")} ref={(el) => void (el ? labels.current.set(s, el) : labels.current.delete(s))}>
            {button(s, failed)}
          </li>
        ))}
      </ul>
      {heldItem && !slot && (
        <p role="status" className="panel absolute inset-x-3 top-3 mx-auto flex w-fit max-w-full items-center gap-2 py-1.5 pr-1.5 pl-4 font-bold">
          {t("holding", { name: heldItem.text })}
          <button type="button" className="grid size-10 place-items-center rounded-full hover:bg-pop hover:text-pop-ink" aria-label={t("close")} onClick={() => set({ held: null })}>
            <X aria-hidden className="size-5" />
          </button>
        </p>
      )}
      {slot && <Compartment key={slot} slot={slot} pack={pack} items={by.get(slot)!} onHeight={setSheet} />}
    </section>
  );
}

function Compartment({ slot, pack, items, onHeight }: { slot: Slot; pack: PackingApi; items: PackingApi["items"]; onHeight: (px: number) => void }) {
  const t = useTranslations("suitcase");
  const tg = useTranslations("goods");
  const [naming, setNaming] = useState<string | null>(null);
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!el.current) return;
    const ro = new ResizeObserver(() => onHeight(el.current?.offsetHeight ?? 0));
    ro.observe(el.current);
    return () => ro.disconnect();
  }, [onHeight]);
  const name = pack.nameOf(slot);
  return (
    <div ref={el} role="group" aria-label={name} data-compartment={slot} className="panel absolute inset-x-3 bottom-20 mx-auto grid max-h-[52%] max-w-[460px] grid-rows-[auto_minmax(0,1fr)_auto] gap-2 p-3 min-[900px]:bottom-4">
      <div className="flex items-center gap-2">
        {pack.editable && pack.list ? (
          <input
            key={name}
            aria-label={t("rename")}
            defaultValue={name}
            maxLength={40}
            onBlur={(e) => pack.rename(slot, e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className="a2b-title min-h-10 min-w-0 flex-1 rounded-lg border-2 border-transparent bg-transparent px-2 text-[20px] hover:border-line focus-visible:border-edge"
          />
        ) : (
          <h2 className="a2b-title flex-1 px-2 text-[20px]">{name}</h2>
        )}
        <button type="button" className="grid size-10 place-items-center rounded-full hover:bg-pop hover:text-pop-ink" aria-label={t("close")} onClick={() => usePackUi.getState().set({ slot: null, held: null })}>
          <X aria-hidden className="size-5" />
        </button>
      </div>
      {items.length ? (
        <SortableList rows={items.map((i) => ({ id: i.id, name: i.text }))} onMove={pack.move} className="grid auto-rows-min divide-y divide-line overflow-y-auto px-2">
          {items.map((i) => (
            <SortableRow key={i.id} id={i.id} name={i.text} editable={pack.editable} className="flex min-h-11 items-center gap-1">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1">
              {naming === i.id ? (
                <NameInput name={i.text} onSave={(text) => pack.save(i, { text })} onClose={() => setNaming(null)} className="min-w-[min(100%,8rem)] flex-1" />
              ) : (
                <span className="max-w-full flex-[1_1_auto] font-semibold [overflow-wrap:anywhere]">{i.text}</span>
              )}
              {pack.editable ? (
                <span className="ml-auto flex shrink-0 items-center">
                  <Stepper name={i.text} qty={qtyOf(i)} onChange={(n) => pack.count(i, n)} />
                  <RenameButton name={i.text} onClick={() => setNaming(i.id)} />
                  <Button variant="ghost" size="icon" className="size-10" aria-label={t("takeOut", { name: i.text })} title={t("takeOut", { name: i.text })} onClick={() => pack.put(i, null)}>
                    <PackageMinus />
                  </Button>
                  <Button variant="ghost" size="icon" className="size-10" aria-label={tg("remove", { name: i.text })} onClick={() => pack.remove(i)}>
                    <Trash2 />
                  </Button>
                </span>
              ) : (
                <span className="num font-extrabold">{qtyOf(i)}</span>
              )}
              </div>
            </SortableRow>
          ))}
        </SortableList>
      ) : (
        <p className="px-2 text-mute">{t("empty")}</p>
      )}
      {pack.editable && <AddBox label={t("addTo", { name })} hint={t("addHint")} button={t("addButton")} onAdd={(x) => void pack.add(x, slot)} />}
    </div>
  );
}
