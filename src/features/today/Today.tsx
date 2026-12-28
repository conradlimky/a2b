"use client";
/**
 * The Today tab (M13, D85): during the trip, the day that matches today's date in its own zone;
 * before or after it (or for an undated trip), a preview of any day from the picker.
 */
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { NativeSelect } from "@/components/form";
import { tripPhase } from "@/domain/today";
import type { TripView } from "@/features/planner/derive";
import { clock } from "@/lib/display";
import { fmtDay } from "@/lib/format";
import { minutesInTz } from "@/lib/time";
import { tzCity } from "@/domain/reservations";
import { TodayDay } from "./TodayDay";
import { useNow } from "./use-now";

export function Today({ view }: { view: TripView }) {
  const t = useTranslations("today");
  const now = useNow();
  const days = view.days;
  const phase = useMemo(() => tripPhase(days.map((d) => ({ date: d.date, tz: d.tz })), now), [days, now]);
  const live = phase.phase === "during" ? phase.index : null;
  const [picked, setPicked] = useState<string | null>(null);
  const pickedIndex = picked ? days.findIndex((d) => d.day.id === picked) : -1;
  const index = pickedIndex >= 0 ? pickedIndex : (live ?? (phase.phase === "after" ? days.length - 1 : 0));
  const d = days[index];
  if (!d) return <p className="px-[max(3vw,10px)] py-6 text-mute">{t("noDays")}</p>;
  const isLive = live === index;
  const nowMin = isLive ? Math.floor(minutesInTz(now, d.tz)) : null;

  const status =
    phase.phase === "during"
      ? t("during", { n: live! + 1, of: days.length, time: clock(minutesInTz(now, days[live!].tz)), place: tzCity(days[live!].tz) })
      : phase.phase === "before"
        ? t("before", { count: phase.daysToGo })
        : phase.phase === "after"
          ? t("after")
          : t("undated");

  return (
    <div className="grid gap-4 px-[max(3vw,10px)] pt-4 pb-24" data-today>
      <header className="grid gap-2">
        <p className="text-[15px]" data-today-status>{status}</p>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="today-day" className="text-[14px] font-semibold">{t("dayPicker")}</label>
          <NativeSelect id="today-day" value={d.day.id} onChange={(e) => setPicked(e.target.value)} className="w-auto">
            {days.map((x, k) => (
              <option key={x.day.id} value={x.day.id}>
                {[t("day", { n: x.n }), x.date && fmtDay(x.date), k === live && t("todayMark")].filter(Boolean).join(" · ")}
              </option>
            ))}
          </NativeSelect>
          {live != null && !isLive && (
            <button type="button" onClick={() => setPicked(null)} className="min-h-11 px-2 font-semibold text-action hover:underline">
              {t("backToToday")}
            </button>
          )}
          {!isLive && <span className="rounded bg-sunk px-2 py-0.5 text-[12.5px] font-semibold text-mute">{t("preview")}</span>}
        </div>
      </header>
      <TodayDay key={d.day.id} view={view} d={d} nowMin={nowMin} />
    </div>
  );
}
