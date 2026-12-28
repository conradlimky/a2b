"use client";
/** In Tonight: when tomorrow starts, when to leave for it and in what weather: what to set the alarm to, and what to lay out. */
import { useTranslations } from "next-intl";
import { dayEnds } from "@/domain/optimise";
import { leaveBy } from "@/domain/today";
import { firstWet } from "@/domain/warnings";
import { useDayWeather } from "@/features/conditions/trip-weather";
import type { DayView } from "@/features/planner/derive";
import { useRoute } from "@/features/planner/legs";
import { usePlannerUi } from "@/features/planner/ui-store";
import { useWarningText } from "@/features/planner/Warnings";
import { clock } from "@/lib/display";
import { fmtDeg } from "@/lib/format";
import { hasLatLng } from "@/lib/geo";
import { parseHM } from "@/lib/time";

export function Tomorrow({ d }: { d: DayView }) {
  const t = useTranslations("today");
  const activeId = usePlannerUi((s) => s.activePlan[d.day.id]);
  const plan = d.plans.find((p) => p.plan.id === activeId) ?? d.plans[0];
  const first = plan.items.find((i) => i.type === "place" && parseHM(i.startTime) != null);
  const leg = useRoute(dayEnds(d.stays).start, first && hasLatLng(first) ? first : null);
  const w = useDayWeather(d.day.id);
  const warning = useWarningText();
  if (!first) return null;
  const start = parseHM(first.startTime)!;
  const out = Math.max(0, leg ? leaveBy(start, leg.route.seconds) : start);
  const hour = Math.floor(out / 60);
  const feels = w?.hours?.[hour]?.feels;
  const wet = firstWet(hour * 60, 24 * 60, w?.hours ?? null);
  return (
    <>
      <p className="text-[14px]" data-tomorrow>
        {t("tomorrow", { time: clock(start), name: first.name })}{" "}
        {leg && <span className="font-semibold">{t("tomorrowLeave", { time: clock(leaveBy(start, leg.route.seconds)) })}</span>}
      </p>
      {w?.daily && (
        <p className="text-[14px]" data-tomorrow-weather>
          {[
            t("weather", { lo: fmtDeg(w.daily.lo), hi: fmtDeg(w.daily.hi), basis: w.daily.basis }) + ".",
            feels != null && t("tomorrowFeels", { feels: fmtDeg(feels), time: clock(out) }),
            wet && warning({ kind: "wet", ...wet }) + ".",
          ].filter(Boolean).join(" ")}
        </p>
      )}
    </>
  );
}
