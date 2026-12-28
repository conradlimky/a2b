"use client";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { ChevronRight } from "lucide-react";
import { liveIndex } from "@/domain/today";
import { fmtDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DayCard } from "./DayCard";
import type { DayView, TripView } from "./derive";
import { PlannerDnd, useDropTarget } from "./dnd";
import { canEdit, useRole } from "./role";
import { SelectionBar } from "./SelectionBar";
import { Calendar } from "./Calendar";
import { usePlannerUi } from "./ui-store";
import { Segmented } from "@/components/form";
import { useNow } from "@/features/today/use-now";
import { Ideas } from "@/features/guides/Ideas";

/** A day chip: jump to the day; while dragging, drop here to add to the end of its Plan A. */
function DayChip({ d, editable }: { d: DayView; editable: boolean }) {
  const t = useTranslations("planner");
  const { setNodeRef: dropRef, isOver } = useDropTarget({ dayPlanId: d.plans[0].plan.id }, !editable, true);
  return (
    <a
      ref={dropRef}
      href={`#day-${d.day.id}`}
      onClick={() => usePlannerUi.getState().focusDay(d.day.id)}
      data-day-chip={d.n}
      className={cn(
        "grid min-w-[62px] shrink-0 rounded-lg border-2 border-line bg-surface px-2 py-1 text-[12px] hover:border-action",
        isOver && "border-action ring-2 ring-action",
      )}
    >
      <span className="flex items-center gap-1 font-bold">
        <i aria-hidden className="size-2.5 rounded-full" style={{ background: d.colour }} />
        {d.n}
      </span>
      <span className="text-mute">{d.date ? fmtDay(d.date).split(" ").slice(1).join(" ") : t("day", { n: d.n })}</span>
    </a>
  );
}

const opened = new Set<string>();

/** During the trip the list opens on today, the first time it's shown in this tab. */
function useStartOnToday(view: TripView) {
  const id = view.bundle.trip.id;
  const today = view.days[liveIndex(view.days, useNow()) ?? 0]?.day.id;
  useEffect(() => {
    if (!today || opened.has(id)) return;
    if (today !== view.days[0].day.id) {
      document.getElementById(`day-${today}`)?.scrollIntoView({ block: "start" });
      const chip = document.querySelector<HTMLElement>(`a[href="#day-${today}"]`);
      if (chip?.parentElement) chip.parentElement.scrollLeft = chip.offsetLeft - 16;
    }
    // a trip that opens on Today draws the itinerary for an instant first: only count it once seen
    const seen = requestAnimationFrame(() => opened.add(id));
    return () => cancelAnimationFrame(seen);
  }, [id, today, view.days]);
}

/**
 * During the trip, days that are over are folded away. They open for whatever leads to one of them
 * (a chip, a pin, Find) and for the printer. Closed, their cards aren't drawn at all: hidden drop targets would catch drags.
 */
function usePastDays(view: TripView) {
  const gone = liveIndex(view.days, useNow()) ?? 0;
  const past = view.days.slice(0, gone);
  const leadsThere = (s: { focusDayId: string | null; selectedId: string | null }) =>
    past.some((d) => d.day.id === s.focusDayId || d.plans.some((p) => p.items.some((i) => i.id === s.selectedId)));
  const [open, setOpen] = useState(() => leadsThere(usePlannerUi.getState()));
  useEffect(() => {
    // at once: the link or scroll that follows needs the card to be there
    const show = () => flushSync(() => setOpen(true));
    const off = usePlannerUi.subscribe((s, was) => {
      if ((s.focusDayId !== was.focusDayId || s.selectedId !== was.selectedId) && leadsThere(s)) show();
    });
    window.addEventListener("beforeprint", show);
    return () => {
      off();
      window.removeEventListener("beforeprint", show);
    };
  });
  return { gone, open, setOpen };
}

export function Itinerary({ view }: { view: TripView }) {
  const t = useTranslations("planner");
  const editable = canEdit(useRole(view.bundle));
  const bias = view.city?.center ?? view.bundle.trip.center;
  const mode = usePlannerUi((s) => s.itineraryView);
  const { gone, open, setOpen } = usePastDays(view);
  useStartOnToday(view);
  const setMode = usePlannerUi((s) => s.setItineraryView);
  const toggle = (
    <div className="flex justify-end pt-3 print:hidden">
      <Segmented label={t("viewAs")} value={mode} onChange={setMode}
        options={[{ value: "list", label: t("asList") }, { value: "calendar", label: t("asCalendar") }]} />
    </div>
  );
  if (mode === "calendar")
    return (
      <div className="px-[max(3vw,14px)] pb-24">
        {toggle}
        <Calendar view={view} editable={editable} />
        <p className="sr-only">{t(editable ? "calendarHint" : "calendarHintReadOnly")}</p>
      </div>
    );
  return (
    <PlannerDnd view={view}>
      <div className="px-[max(3vw,14px)] pb-24">
        {toggle}
        {editable && <Ideas view={view} />}
        <nav
          aria-label={t("dayChips")}
          className="sticky top-[45px] z-[5] -mx-[max(3vw,14px)] flex gap-1.5 print:hidden overflow-x-auto tinted/95 px-[max(3vw,14px)] pt-3 pb-2 backdrop-blur"
        >
          {view.days.map((d) => (
            <DayChip key={d.day.id} d={d} editable={editable} />
          ))}
        </nav>
        {gone > 0 && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-5 flex min-h-11 items-center gap-2 font-semibold print:hidden" data-past-days>
            <ChevronRight aria-hidden className={cn("size-4 transition-transform", open && "rotate-90")} />
            {t("pastDays", { count: gone })}
          </button>
        )}
        {view.days.slice(open ? 0 : gone).map((d) => (
          <DayCard
            key={d.day.id}
            view={d}
            city={view.city}
            currency={view.bundle.trip.currency}
            tripId={view.bundle.trip.id}
            editable={editable}
            bias={bias}
          />
        ))}
        {editable && <SelectionBar />}
      </div>
    </PlannerDnd>
  );
}
