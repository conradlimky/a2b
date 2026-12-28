"use client";
/** Calendar view of the itinerary: a column per day (its shown plan), stops and timed notes as time blocks. */
import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { useUpdateItem } from "@/data/hooks";
import { calendarPatch, hourRange, lanes } from "@/domain/calendar";
import { liveIndex } from "@/domain/today";
import { schedule } from "@/domain/warnings";
import { clock } from "@/lib/display";
import { fmtDay } from "@/lib/format";
import { CalendarBlock, type BlockMove } from "./CalendarBlock";
import type { DayView, TripView } from "./derive";
import { usePlannerUi } from "./ui-store";

/** zoom steps, px per minute (0.8 = 48 px an hour) */
const SCALES = [0.5, 0.8, 1.4, 2.2];
const COL = 148;
const HEAD = 56;

const shownPlan = (d: DayView, active: Record<string, string>) => d.plans.find((p) => p.plan.id === active[d.day.id]) ?? d.plans[0];

export function Calendar({ view, editable }: { view: TripView; editable: boolean }) {
  const t = useTranslations("calendar");
  const active = usePlannerUi((s) => s.activePlan);
  const ppm = usePlannerUi((s) => s.calendarScale);
  const { showPlan, setCalendarScale, openDetails: open } = usePlannerUi.getState();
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
  // zooming keeps the time in the middle of the box where it is
  const drawn = useRef(ppm);
  useLayoutEffect(() => {
    const el = box.current;
    if (el && drawn.current !== ppm) el.scrollTop = ((el.scrollTop + (el.clientHeight - HEAD) / 2) / drawn.current) * ppm - (el.clientHeight - HEAD) / 2;
    drawn.current = ppm;
  }, [ppm]);
  const step = SCALES.indexOf(ppm);
  const zoom = (by: number, label: string, Icon: typeof Plus) => (
    <button type="button" aria-label={label} disabled={!SCALES[step + by]} onClick={() => setCalendarScale(SCALES[step + by])}
      className="grid h-full flex-1 place-items-center hover:bg-pop hover:text-pop-ink disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-current">
      <Icon className="size-4" aria-hidden />
    </button>
  );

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
          <div className="sticky top-0 z-[1] flex h-14 border-b border-line bg-surface">
            {zoom(-1, t("zoomOut"), Minus)}
            {zoom(1, t("zoomIn"), Plus)}
          </div>
          <div className="relative" style={{ height: (hi - lo) * ppm }}>
            {hours.map((h) => (
              <span key={h} className="num absolute right-1.5 -translate-y-1/2 text-[11px] text-mute" style={{ top: (h - lo) * ppm }}>
                {clock(h)}
              </span>
            ))}
          </div>
        </div>
        {cols.map(({ d, p, slots }, ci) => {
          const blocks = p.items.flatMap((it) => {
            const s = slots.get(it.id);
            return s && (it.type === "place" || it.startTime) ? [{ it, id: it.id, start: s.start, end: Math.max(s.start + 15, s.end), estimated: s.estimated }] : [];
          });
          const place = lanes(blocks);
          const loose = p.items.filter((i) => !slots.has(i.id) && i.type === "place");
          return (
            <section key={d.day.id} aria-label={`${t("day", { n: d.n })}${d.date ? `, ${fmtDay(d.date)}` : ""}`} className="shrink-0 border-r border-line" style={{ width: COL }}>
              <header className="sticky top-0 z-[2] h-14 border-b border-line bg-surface px-2 py-1.5 text-[12.5px]">
                <span className="flex items-center gap-1.5 font-bold">
                  <i aria-hidden className="size-2.5 rounded-full" style={{ background: d.colour }} />
                  {t("day", { n: d.n })}
                  {d.plans.length > 1 && (
                    <select aria-label={t("planOf", { n: d.n })} value={p.plan.id} onChange={(e) => showPlan(d.day.id, e.target.value)}
                      className="-my-1 h-6 min-w-0 flex-1 rounded-md border border-line bg-surface font-semibold">
                      {d.plans.map((x) => (
                        <option key={x.plan.id} value={x.plan.id}>{t("plan", { label: x.plan.label })}{x.plan.title ? `: ${x.plan.title}` : ""}</option>
                      ))}
                    </select>
                  )}
                </span>
                {d.date && <span className="block text-mute">{fmtDay(d.date)}</span>}
                {loose.length > 0 && <span className="block truncate text-[11px] text-mute" title={loose.map((i) => i.name).join(", ")}>{t("unscheduled", { count: loose.length })}</span>}
              </header>
              <div className="relative" style={{ height: (hi - lo) * ppm }}>
                {hours.map((h) => (
                  <i key={h} aria-hidden className="absolute inset-x-0 border-t border-line/70" style={{ top: (h - lo) * ppm }} />
                ))}
                {blocks.map(({ it, start, end, estimated }) => (
                  <CalendarBlock
                    key={it.id}
                    item={it}
                    label={p.labels.get(it.id)}
                    start={start}
                    duration={end - start}
                    estimated={estimated}
                    colour={d.colour}
                    ppm={ppm}
                    colWidth={COL}
                    top={(start - lo) * ppm}
                    {...place.get(it.id)!}
                    editable={editable}
                    onMove={(m) => move(ci, it.id, m)}
                    onOpen={() => open(it.id)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
