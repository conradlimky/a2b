"use client";
/** In Tonight: when tomorrow starts and when to leave for it, so you know what to set the alarm to. */
import { useTranslations } from "next-intl";
import { dayEnds } from "@/domain/optimise";
import { leaveBy } from "@/domain/today";
import type { DayView } from "@/features/planner/derive";
import { useRoute } from "@/features/planner/legs";
import { usePlannerUi } from "@/features/planner/ui-store";
import { hasLatLng } from "@/lib/geo";
import { fmtHM, parseHM } from "@/lib/time";

export function Tomorrow({ d }: { d: DayView }) {
  const t = useTranslations("today");
  const activeId = usePlannerUi((s) => s.activePlan[d.day.id]);
  const plan = d.plans.find((p) => p.plan.id === activeId) ?? d.plans[0];
  const first = plan.items.find((i) => i.type === "place" && parseHM(i.startTime) != null);
  const leg = useRoute(dayEnds(d.stays).start, first && hasLatLng(first) ? first : null);
  if (!first) return null;
  const start = parseHM(first.startTime)!;
  return (
    <p className="text-[14px]" data-tomorrow>
      {t("tomorrow", { time: fmtHM(start), name: first.name })}{" "}
      {leg && <span className="font-semibold">{t("tomorrowLeave", { time: fmtHM(leaveBy(start, leg.route.seconds)) })}</span>}
    </p>
  );
}
