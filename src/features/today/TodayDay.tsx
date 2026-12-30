"use client";
/** One day in the Today tab: conditions, tonight's stay, now and next, running late, the stops. */
import { BedDouble, Check, CloudSnow, StickyNote, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Segmented } from "@/components/form";
import { useUpdateItem } from "@/data/hooks";
import { dayEnds } from "@/domain/optimise";
import { dayStatus } from "@/domain/today";
import { wetAt } from "@/domain/warnings";
import type { Item } from "@/domain/types";
import type { DayView, TripView } from "@/features/planner/derive";
import { FreeTime } from "@/features/planner/FreeTime";
import { StopBadge } from "@/features/planner/ItemRow";
import { departOf, useLegs, useRoute } from "@/features/planner/legs";
import { dayMapApp } from "@/features/planner/map-app";
import { WarningChips } from "@/features/planner/Warnings";
import { canEdit, useRole } from "@/features/planner/role";
import { usePlannerUi } from "@/features/planner/ui-store";
import { useDayWeather } from "@/features/conditions/trip-weather";
import { clock, clockText } from "@/lib/display";
import { fmtDeg } from "@/lib/format";
import { hasLatLng, type LatLng } from "@/lib/geo";
import { fmtDuration } from "@/lib/time";
import { cn } from "@/lib/utils";
import { providers } from "@/providers/registry";
import { OnTheWay } from "./OnTheWay";
import { NowNext } from "./NowNext";
import { Spent } from "./Spent";
import { Tomorrow } from "./Tomorrow";

interface Props {
  view: TripView;
  d: DayView;
  /** minutes after midnight when this day is today, else null (a preview) */
  nowMin: number | null;
}

export function TodayDay({ view, d, nowMin }: Props) {
  const t = useTranslations("today");
  const editable = canEdit(useRole(view.bundle));
  const activeId = usePlannerUi((s) => s.activePlan[d.day.id]);
  const current = d.plans.find((p) => p.plan.id === activeId) ?? d.plans[0];
  const items = current.items.filter((i) => i.type === "place");
  const legs = useLegs(current.plan.id, current.items).data;
  const stops = dayStatus(items, nowMin);
  const placed = new Map(stops.map((s) => [s.item.id, s]));
  // notes keep their place in the day: "Buy crampons" at 12:00 is part of it too
  const rows = current.items.filter((i) => i.type === "note" || placed.has(i.id));
  const w = useDayWeather(d.day.id);
  const update = useUpdateItem(view.bundle.trip.id);
  const next = view.days[view.days.indexOf(d) + 1];
  const { openDetails, showPlan } = usePlannerUi.getState();
  const dir = providers().directions(dayMapApp(view.bundle.trip, d, current.items));
  const stay = d.stays.sleeping[0];
  const { start: bed, end: home, startName, endName } = dayEnds(d.stays);
  const last = items.filter((i): i is Item & LatLng => hasLatLng(i)).at(-1);
  const back = useRoute(last ?? null, home, last && departOf(last));
  // the map follows the day on show
  useEffect(() => usePlannerUi.getState().focusDay(d.day.id), [d.day.id]);

  return (
    <div className="grid gap-4">
      <section aria-label={t("conditions")} className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <i className="inline-block size-2.5 rounded-full" style={{ background: d.colour }} aria-hidden />
          {t("day", { n: d.n })}
        </span>
        {w?.daily && (
          <span className="inline-flex items-center gap-1" data-today-weather>
            <CloudSnow className="size-3.5 text-mute" aria-hidden />
            {t("weather", { lo: fmtDeg(w.daily.lo), hi: fmtDeg(w.daily.hi), basis: w.daily.basis })}
          </span>
        )}
        {d.sun && (
          <span className="inline-flex items-center gap-1">
            <Sun className="size-3.5 text-mute" aria-hidden />
            {t("sun", { rise: clock(d.sun.rise), set: clock(d.sun.set) })}
          </span>
        )}
      </section>

      {d.plans.length > 1 && (
        <Segmented
          label={t("planPicker")}
          value={current.plan.id}
          options={d.plans.map((p) => ({ value: p.plan.id, label: t("plan", { label: p.plan.label }) }))}
          onChange={(id) => showPlan(d.day.id, id)}
        />
      )}

      {nowMin != null && (
        <NowNext view={view} stops={stops} items={items} all={current.items} legs={legs} dir={dir} bed={bed && { ...bed, name: startName! }} editable={editable} nowMin={nowMin} />
      )}

      <section aria-labelledby="today-stops" className="grid gap-1">
        <h3 id="today-stops" className="font-semibold">{t("stops")}</h3>
        {!rows.length && <p className="text-mute">{t("noStops")}</p>}
        <ol className="grid gap-0.5">
          {rows.map((item) => {
            const { start, end, status } = placed.get(item.id) ?? { start: null, end: null, status: item.visited ? "done" : "note" };
            const isNote = !placed.has(item.id);
            const wet = start != null && end != null && status !== "done" ? wetAt(item, start, end, w?.hours ?? null) : null;
            return (
              <li key={item.id} data-today-stop={status} className={cn("flex min-h-11 items-center gap-3 rounded-lg px-2 max-sm:gap-2 max-sm:px-1", status === "now" && "bg-sunk")}>
                <span className="w-[92px] shrink-0 tabular-nums max-sm:w-[78px] max-sm:text-[12px] text-[13px] text-mute">
                  {start != null && end != null ? `${clock(start)}–\u200b${clock(end)}` : isNote ? clockText(item.startTime) : t("noTime")}
                </span>
                <span className="grid w-7 shrink-0 place-items-center" aria-hidden>
                  {isNote ? <StickyNote className="size-4 text-mute" /> : <StopBadge label={current.labels.get(item.id) ?? ""} colour={d.colour} />}
                </span>
                <button type="button" onClick={() => openDetails(item.id)} className={cn("min-w-0 flex-1 py-1 text-left hover:underline", status === "done" && "text-mute")}>
                  <span className="line-clamp-2">{item.name}</span>
                  {wet && <span className="text-[13px]"><WarningChips warnings={[{ kind: "wet", ...wet }]} /></span>}
                </button>
                {(status === "now" || status === "next") && (
                  <span className="rounded bg-action px-1.5 text-[12px] font-semibold text-action-ink">{t(`status.${status}`)}</span>
                )}
                {editable && (
                  <button
                    type="button"
                    aria-pressed={item.visited}
                    onClick={() => update.mutate({ id: item.id, patch: { visited: !item.visited } })}
                    className={cn(
                      "min-h-9 shrink-0 rounded-md border-2 border-line px-2 text-[13px] font-semibold max-sm:size-11",
                      item.visited ? "bg-[var(--action)] text-action-ink" : "text-mute hover:bg-sunk",
                    )}
                  >
                    <Check aria-hidden className="mx-auto size-5 sm:hidden" />
                    <span className="max-sm:sr-only">{t(isNote ? "noteDone" : "beenHere")}</span>
                    <span className="sr-only"> ({item.name})</span>
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        {editable && <FreeTime day={d} plan={current} trip={view} now={nowMin} />}
      </section>

      <OnTheWay view={view} d={d} items={stops.filter((s) => s.status !== "done").map((s) => s.item)} />

      {d.date && <Spent bundle={view.bundle} date={d.date} live={nowMin != null} editable={editable} />}

      {(stay || d.stays.checkOut.length > 0) && (
        <section aria-labelledby="today-stay" className="grid gap-1 rounded-2xl border-2 border-line p-3">
          <h3 id="today-stay" className="inline-flex items-center gap-1.5 font-semibold">
            <BedDouble className="size-4 text-mute" aria-hidden /> {t(stay || next ? "tonight" : "checkOutTitle")}
          </h3>
          {d.stays.checkOut.map((r) => (
            <p key={r.id} className="text-[14px]">{t("checkOut", { name: r.title })}</p>
          ))}
          {stay ? (
            <p className="text-[14px]" data-today-stay>
              {t("stay", { name: stay.reservation.title, night: stay.night, of: stay.of })}{" "}
              {stay.reservation.lat != null && stay.reservation.lng != null && (
                <a
                  className="font-semibold text-action hover:underline"
                  href={dir.placeUrl({ name: stay.reservation.title, lat: stay.reservation.lat, lng: stay.reservation.lng })}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("onMap")}
                </a>
              )}
            </p>
          ) : (
            next && <p className="text-[14px] text-mute">{t("noStay")}</p>
          )}
          {back && last && (
            <p className="text-[14px]" data-way-back>
              {t("wayBack", { name: last.name, time: fmtDuration(Math.max(1, Math.round(back.route.seconds / 60))), mode: back.mode })}{" "}
              {back.mode === "transit" && d.city?.lastTransit != null && <>{t("lastTrains", { time: clock(d.city.lastTransit) })} </>}
              <a className="font-semibold text-action hover:underline" href={dir.url(last, { ...home!, name: endName! }, back.mode)} target="_blank" rel="noreferrer">
                {t("directions")}
                <span className="sr-only"> ({endName})</span>
              </a>
            </p>
          )}
          {next && <Tomorrow d={next} />}
        </section>
      )}
    </div>
  );
}
