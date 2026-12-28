"use client";
/** The packing list beside the 3D suitcase (M24): what's still to pack, then each compartment. */
import { PackageOpen, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { NativeSelect } from "@/components/form";
import { NameInput, RenameButton } from "@/components/Rename";
import { SortableList, SortableRow } from "@/components/SortableList";
import { Button } from "@/components/ui/button";
import { contents, homeOf, isSlot, qtyOf, SLOTS, slotOf, type Slot } from "@/domain/packing";
import type { ChecklistItem, TripBundle } from "@/domain/types";
import { AddBox } from "@/features/goods/AddBox";
import { Stepper } from "@/features/goods/Stepper";
import { usePlannerUi } from "@/features/planner/ui-store";
import { cn } from "@/lib/utils";
import { PackingIdeas } from "./PackingIdeas";
import { usePacking, usePackUi, type PackingApi } from "./use-packing";

export function Packing({ bundle }: { bundle: TripBundle }) {
  const t = useTranslations("suitcase");
  const tg = useTranslations("goods");
  const pack = usePacking(bundle);
  const { set } = usePackUi.getState();
  const { editable, lists, list, items } = pack;
  const by = contents(items);
  const left = by.get(null)!;
  return (
    <div className="grid gap-5 px-[max(3vw,14px)] pt-5 pb-24" data-packing>
      <div className="flex flex-wrap items-center gap-3">
        {items.length > 0 && (
          <p className="num text-[17px] font-extrabold" data-packed>
            {t("packed", { done: items.length - left.length, total: items.length })}
          </p>
        )}
        {editable && items.length > left.length && (
          <Button variant="outline" onClick={pack.repack}>
            <PackageOpen aria-hidden /> {t("repack")}
          </Button>
        )}
        {lists.length > 1 && (
          <NativeSelect aria-label={tg("list")} value={list!.id} onChange={(e) => set({ listId: e.target.value, slot: null, held: null })} className="ml-auto max-w-56">
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </NativeSelect>
        )}
      </div>
      {editable && <AddBox label={t("add")} hint={t("addHint")} button={t("addButton")} onAdd={(x) => void pack.add(x, null)} />}
      {editable && <PackingIdeas bundle={bundle} into={list} />}
      {!editable && items.length === 0 && <p className="text-mute">{t("nothing")}</p>}
      {items.length > 0 && (
        <section aria-labelledby="to-pack" className="panel-flat p-4">
          <h2 id="to-pack" className="a2b-title text-[20px]">
            {left.length ? t("toPack") : t("allPacked")}
          </h2>
          {/* cube by cube once things have a place to go back to */}
          {[null, ...SLOTS].map((s) => {
            const rows = left.filter((i) => (isSlot(i.slot) ? i.slot : null) === s);
            return rows.length > 0 && (
              <div key={s ?? "new"} data-goes-in={s ?? ""}>
                {s && <h3 className="mt-3 text-[13px] font-bold text-mute">{pack.nameOf(s)}</h3>}
                <Rows pack={pack} items={rows} />
              </div>
            );
          })}
        </section>
      )}
      {SLOTS.filter((s) => by.get(s)!.length).map((s) => (
        <section key={s} aria-label={pack.nameOf(s)} className="panel-flat p-4" data-slot-list={s}>
          <h2 className="a2b-title text-[20px]">
            <button
              type="button"
              className="min-h-9 text-left underline-offset-4 hover:underline"
              onClick={() => {
                set({ slot: s, held: null });
                usePlannerUi.getState().setMobileView("map");
              }}
            >
              {pack.nameOf(s)}
            </button>
          </h2>
          <Rows pack={pack} items={by.get(s)!} />
        </section>
      ))}
    </div>
  );
}

function Rows({ pack, items }: { pack: PackingApi; items: ChecklistItem[] }) {
  const t = useTranslations("suitcase");
  const tg = useTranslations("goods");
  const [naming, setNaming] = useState<string | null>(null);
  return (
    <SortableList rows={items.map((i) => ({ id: i.id, name: i.text }))} onMove={pack.move} className="grid divide-y divide-line">
      {items.map((i) => {
        const again = !i.done && isSlot(i.slot);
        return (
        <SortableRow key={i.id} id={i.id} name={i.text} editable={pack.editable} className="flex min-h-12 flex-wrap items-center gap-x-2 py-1" data-pack={i.text}>
          {pack.editable && !i.done && (
            <label className="-mx-2 grid size-10 shrink-0 cursor-pointer place-items-center">
              <input type="checkbox" aria-label={t("tick", { name: i.text, place: pack.nameOf(homeOf(i)) })} onChange={() => pack.put(i, homeOf(i))} className="size-5 accent-[var(--action)]" />
            </label>
          )}
          {naming === i.id ? (
            <NameInput name={i.text} onSave={(text) => pack.save(i, { text })} onClose={() => setNaming(null)} className="min-w-24 flex-1" />
          ) : (
            <span className="min-w-24 flex-1 font-semibold [overflow-wrap:anywhere] sm:min-w-20">{i.text}</span>
          )}
          {pack.editable ? (
            <>
              {/* packing again on a phone: one line each */}
              {again && <span className="num font-extrabold sm:hidden">{qtyOf(i)}</span>}
              <span className={cn("inline-flex", again && "max-sm:hidden")}>
                <Stepper name={i.text} qty={qtyOf(i)} onChange={(n) => pack.count(i, n)} />
              </span>
              <span className="flex items-center">
                <NativeSelect aria-label={t("where", { name: i.text })} value={slotOf(i) ?? ""} onChange={(e) => pack.put(i, (e.target.value || null) as Slot | null)} className={cn("w-40 sm:w-32", again && "max-sm:hidden")}>
                  <option value="">{t("notPacked")}</option>
                  {SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {pack.nameOf(s)}
                    </option>
                  ))}
                </NativeSelect>
                <RenameButton name={i.text} onClick={() => setNaming(i.id)} />
                <Button variant="ghost" size="icon" className="size-10" aria-label={tg("remove", { name: i.text })} onClick={() => pack.remove(i)}>
                  <Trash2 />
                </Button>
              </span>
            </>
          ) : (
            <span className="num font-extrabold">{qtyOf(i)}</span>
          )}
        </SortableRow>
        );
      })}
    </SortableList>
  );
}
