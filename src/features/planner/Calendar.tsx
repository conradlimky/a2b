"use client";
/** Calendar view of the itinerary: a column per day (its shown plan), stops as time blocks. */
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { useUpdateItem } from "@/data/hooks";
import { calendarPatch, hourRange } from "@/domain/calendar";
import { liveIndex } from "@/domain/today";
import { schedule } from "@/domain/warnings";
import { fmtDay } from "@/lib/format";
import { fmtHM } from "@/lib/time";
import { CalendarBlock, type BlockMove } from "./CalendarBlock";
import type { DayView, TripView } from "./derive";
import { usePlannerUi } from "./ui-store";

const PPM = 0.8; // px per minute: 48 px an hour
const COL = 148;

const shownPlan = (d: DayView, active: Record<string, string>) => d.plans.find((p) => p.plan.id === active[d.day.id]) ?? d.plans[0];

export function Calendar({ view, editable }: { view: TripView; editable: boolean }) {
  const t = useTranslations("calendar");
  const active = usePlannerUi((s) => s.activePlan);
  const update = useUpdateItem(view.bundle.trip.id);
  const cols = useMemo(
    () =>
      view.days.map((d) => {
        const p = shownPlan(d, active);
        return { d, p, slots: schedule(p.items, new Map()) };
      }),
    [view.days, active],
  );
  // during the trip, today's column comes first
  const box = useRef<HTMLDivElement>(null);
  const days = useRef(view.days);
  useEffect(() => {
    if (box.current) box.current.scrollLeft = (liveIndex(days.current, Date.now()) ?? 0) * COL;
  }, []);
  const [lo, hi] = hourRange(cols.flatMap((c) => [...c.slots.values()]));
  const plans = useMemo(() => new Map(view.bundle.plans.map((p) => [p.id, view.bundle.items.filter((i) => i.dayPlanId === p.id)])), [view.bundle]);
  const hours = Array.from({ length: (hi - lo) / 60 + 1 }, (_, k) => lo + k * 60);
  const open = usePlannerUi.getState().openDetails;

  function move(col: number, itemId: string, m: BlockMove) {
    const target = cols[Math.max(0, Math.min(cols.length - 1, col + m.days))];
    const item = view.bundle.items.find((i) => i.id === itemId);
    if (!item) return;
    const patch = calendarPatch(plans, item, { itemId, planId: target.p.plan.id, start: Math.max(0, m.start), duration: m.duration });
    update.mutate({ id: itemId, patch }, { onError: (e) => toast.error(e.message) });
  }

  return (
    <div ref={box} className="mt-3 overflow-auto panel-flat" style={{ maxHeight: "75vh" }} data-calendar>
      <div className="relative flex" style={{ width: 56 + cols.length * COL }}>
        <div className="sticky left-0 z-[3] w-14 shrink-0 border-r border-line bg-surface">
          <div className="sticky top-0 h-14 border-b border-line bg-surface" />
          <div className="relative" style={{ height: (hi - lo) * PPM }}>
            {hours.map((h) => (
              <span key={h} className="num absolute right-1.5 -translate-y-1/2 text-[11px] text-mute" style={{ top: (h - lo) * PPM }}>
                {fmtHM(h)}
              </span>
            ))}
          </div>
        </div>
        {cols.map(({ d, p, slots }, ci) => {
          const loose = p.items.filter((i) => !slots.has(i.id) && i.type === "place");
          return (
            <section key={d.day.id} aria-label={`${t("day", { n: d.n })}${d.date ? `, ${fmtDay(d.date)}` : ""}`} className="shrink-0 border-r border-line" style={{ width: COL }}>
              <header className="sticky top-0 z-[2] h-14 border-b border-line bg-surface px-2 py-1.5 text-[12.5px]">
                <span className="flex items-center gap-1.5 font-bold">
                  <i aria-hidden className="size-2.5 rounded-full" style={{ background: d.colour }} />
                  {t("day", { n: d.n })}
                  {d.plans.length > 1 && <span className="font-semibold text-mute">· {t("plan", { label: p.plan.label })}</span>}
                </span>
                {d.date && <span className="block text-mute">{fmtDay(d.date)}</span>}
                {loose.length > 0 && <span className="block truncate text-[11px] text-mute" title={loose.map((i) => i.name).join(", ")}>{t("unscheduled", { count: loose.length })}</span>}
              </header>
              <div className="relative" style={{ height: (hi - lo) * PPM }}>
                {hours.map((h) => (
                  <i key={h} aria-hidden className="absolute inset-x-0 border-t border-line/70" style={{ top: (h - lo) * PPM }} />
                ))}
                {p.items.map((it) => {
                  const s = slots.get(it.id);
                  if (!s || it.type !== "place") return null;
                  return (
                    <CalendarBlock
                      key={it.id}
                      item={it}
                      label={p.labels.get(it.id)}
                      start={s.start}
                      duration={Math.max(15, s.end - s.start)}
                      estimated={s.estimated}
                      colour={d.colour}
                      ppm={PPM}
                      colWidth={COL}
                      top={(s.start - lo) * PPM}
                      editable={editable}
                      onMove={(m) => move(ci, it.id, m)}
                      onOpen={() => open(it.id)}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
