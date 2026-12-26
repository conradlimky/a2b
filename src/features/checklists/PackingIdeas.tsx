"use client";
/** Packing ideas (M14, D88) at the top of the Checklists tab: tick, then add to the packing list. */
import { Luggage } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSaveChecklist, useSaveChecklistItem } from "@/data/checklist-hooks";
import type { Checklist, TripBundle } from "@/domain/types";
import { useTripWeather } from "@/features/conditions/trip-weather";
import { fmtDeg } from "@/lib/format";
import { bySortKey, keyBetween } from "@/lib/order";
import { packingIdeas, type PackingId, type WeatherDay } from "./packing";

/** temperatures in the reasons are shown in the reader's units */
const deg = (why: Record<string, string | number>) =>
  Object.fromEntries(Object.entries(why).filter(([k, v]) => (k === "lo" || k === "hi") && typeof v === "number").map(([k, v]) => [k, fmtDeg(v as number)]));

/** `into` = the list to add to (null = make a packing list); by default the first that looks like one */
export function PackingIdeas({ bundle, into }: { bundle: TripBundle; into?: Checklist | null }) {
  const t = useTranslations("packing");
  const { byDay } = useTripWeather();
  const weather = [...byDay.values()].flatMap((w): WeatherDay[] => (w.daily ? [w.daily] : []));
  const ideas = packingIdeas(bundle, weather);
  const [off, setOff] = useState<Set<PackingId>>(new Set());
  const saveList = useSaveChecklist(bundle.trip.id);
  const saveItem = useSaveChecklistItem(bundle.trip.id);
  if (!ideas.length) return null;

  const lists = bySortKey(bundle.checklists);
  const target = into !== undefined ? (into ?? undefined) : lists.find((c) => /pack/i.test(c.title)) ?? lists.find((c) => c.kind === "packing");
  const chosen = ideas.filter((x) => !off.has(x.id));
  const listName = target?.title ?? t("listTitle");

  const add = async () => {
    let listId = target?.id;
    try {
      if (!listId) {
        listId = crypto.randomUUID();
        const head = { id: listId, tripId: bundle.trip.id, dayId: null, title: t("listTitle"), kind: "packing" as const, sortKey: keyBetween(lists.at(-1)?.sortKey ?? null, null) };
        await saveList.mutateAsync(head);
      }
      let after = target ? (bySortKey(target.items).at(-1)?.sortKey ?? null) : null;
      for (const x of chosen) {
        const sortKey = keyBetween(after, null);
        after = sortKey;
        saveItem.mutate(
          { checklistId: listId, item: { id: crypto.randomUUID(), text: t(`items.${x.id}`), done: false, assigneeId: null, amount: null, currency: null, sortKey } },
          { onError: (e) => toast.error(e.message) },
        );
      }
      toast.success(t("added", { count: chosen.length, list: listName }));
      setOff(new Set());
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <section aria-labelledby="packing-ideas" className="grid gap-3 rounded-[14px] border border-dashed border-line p-4" data-packing-ideas>
      <div>
        <h2 id="packing-ideas" className="inline-flex items-center gap-2 font-semibold">
          <Luggage className="size-4 text-mute" aria-hidden /> {t("title")}
        </h2>
        <p className="text-[14px] text-mute">{t("intro")}</p>
      </div>
      <ul className="grid gap-0.5">
        {ideas.map((x) => (
          <li key={x.id}>
            <label className="flex min-h-11 items-start gap-3 rounded px-1 py-1.5 hover:bg-sunk">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--action)]" checked={!off.has(x.id)}
                onChange={(e) => {
                  const next = new Set(off);
                  if (e.target.checked) next.delete(x.id);
                  else next.add(x.id);
                  setOff(next);
                }} />
              <span className="grid">
                <span className="font-semibold">{t(`items.${x.id}`)}</span>
                <span className="text-[13px] text-mute">{t(`why.${x.id}`, { ...x.why, ...deg(x.why) })}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <Button type="button" className="h-11 w-fit px-4" disabled={!chosen.length || saveList.isPending} onClick={add}>
        {t("add", { count: chosen.length, list: listName })}
      </Button>
    </section>
  );
}
