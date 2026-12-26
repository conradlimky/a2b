"use client";
/**
 * The trip as a list of stops with their addresses, over the map: for a taxi driver, or when
 * the map can't load (offline with no saved tiles). Copy puts name + address on the clipboard.
 */
import { Copy, List, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import type { Item } from "@/domain/types";
import type { TripView } from "@/features/planner/derive";
import { fmtDay } from "@/lib/format";

const where = (i: Item) => i.address || (i.lat != null && i.lng != null ? `${i.lat.toFixed(5)}, ${i.lng.toFixed(5)}` : "");

export function AddressList({ view, open: startOpen = false }: { view: TripView; open?: boolean }) {
  const t = useTranslations("offline");
  const tc = useTranslations("conditions");
  const [open, setOpen] = useState(startOpen);
  const copy = (i: Item) =>
    navigator.clipboard.writeText([i.name, where(i)].filter(Boolean).join("\n")).then(
      () => toast.success(t("copied")),
      () => toast.error(where(i)),
    );
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="absolute right-3 bottom-9 flex min-h-10 items-center gap-1.5 rounded-full border-[2.5px] border-edge bg-surface px-3 text-[13px] font-bold text-ink hover:bg-pop hover:text-pop-ink"
      >
        <List aria-hidden className="size-4" /> {t("addresses")}
      </button>
    );
  return (
    <section aria-label={t("addressesTitle")} className="absolute inset-3 z-10 flex flex-col overflow-hidden rounded-2xl border-[2.5px] border-edge bg-surface text-ink">
      <header className="flex items-start gap-2 border-b border-line p-3">
        <div className="flex-1">
          <h2 className="font-semibold">{t("addressesTitle")}</h2>
          <p className="text-[13px] text-mute">{t("addressesHint")}</p>
        </div>
        <button type="button" aria-label={t("close")} onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-sunk">
          <X aria-hidden className="size-4" />
        </button>
      </header>
      <div className="flex-1 overflow-y-auto p-3">
        {view.days.map((d) => {
          const p = d.plans[0];
          const stops = (p?.items ?? []).filter((i) => i.type === "place");
          if (!stops.length) return null;
          return (
            <div key={d.day.id} className="mb-4">
              <h3 className="mb-1 flex items-center gap-2 text-[14px] font-semibold">
                <i className="inline-block size-2.5 rounded-full" style={{ background: d.colour }} aria-hidden />
                {d.day.title || tc("day", { n: d.n })}
                {d.date && <span className="font-normal text-mute">{fmtDay(d.date)}</span>}
              </h3>
              <ol className="grid gap-1">
                {stops.map((i) => (
                  <li key={i.id} className="flex items-start gap-2 rounded-lg px-1 py-1 text-[13.5px] hover:bg-sunk" data-address={i.name}>
                    <span className="num w-7 shrink-0 pt-0.5 text-right text-[12px] font-semibold" style={{ color: d.colour }}>
                      {p.labels.get(i.id)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{i.name}</span>
                      <span className="block text-mute">{where(i) || t("noAddress")}</span>
                    </span>
                    <button type="button" aria-label={`${t("copy")}: ${i.name}`} onClick={() => copy(i)} className="grid size-9 shrink-0 place-items-center rounded-full text-mute hover:text-ink">
                      <Copy aria-hidden className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}
