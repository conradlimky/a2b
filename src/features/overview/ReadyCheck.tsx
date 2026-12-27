"use client";
/** Ready check (M14, D87): the open ends before you leave, each with a link to where it's fixed. */
import { CircleCheck, CircleDot } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { liveIndex, tripPhase } from "@/domain/today";
import { useTripWeather } from "@/features/conditions/trip-weather";
import type { TripView } from "@/features/planner/derive";
import { usePlannerUi } from "@/features/planner/ui-store";
import { useNow } from "@/features/today/use-now";
import { minutesInTz } from "@/lib/time";
import { readiness, type Concern, type ReadyFinding } from "./ready";

const SHOWN = 3;

function open(f: ReadyFinding) {
  const ui = usePlannerUi.getState();
  ui.setTab(f.tab);
  if (f.dayId && f.tab === "itinerary") {
    ui.focusDay(f.dayId);
    // the itinerary mounts on the next frame
    requestAnimationFrame(() => document.getElementById(`day-${f.dayId}`)?.scrollIntoView({ block: "start" }));
  }
}

export function ReadyCheck({ view }: { view: TripView }) {
  const t = useTranslations("ready");
  const now = useNow();
  const live = liveIndex(view.days, now);
  const from = live ?? 0;
  const nowMin = live == null ? null : Math.floor(minutesInTz(now, view.days[live].tz));
  const { byDay } = useTripWeather();
  const findings = useMemo(() => readiness(view, from, { hours: (id) => byDay.get(id)?.hours ?? null, nowMin }), [view, from, byDay, nowMin]);
  const phase = tripPhase(view.days.map((d) => ({ date: d.date, tz: d.tz })), now).phase;
  if (phase === "after") return null;
  const concern = (c: Concern) =>
    c.name && c.n != null ? t("onDay", { name: c.name, n: c.n }) : (c.name ?? t("day", { n: c.n ?? 0 }));
  const list = (f: ReadyFinding) => {
    const shown = f.what.slice(0, SHOWN).map(concern).join(", ");
    return f.what.length > SHOWN ? t("more", { list: shown, count: f.what.length - SHOWN }) : shown;
  };
  return (
    <div className="grid gap-3" data-ready>
      <p className="text-[15px]" data-ready-summary>
        {findings.length ? t(phase === "during" ? "summaryDuring" : "summary", { count: findings.length }) : t("allSet")}
      </p>
      {findings.length > 0 && (
        <ul className="grid gap-2">
          {findings.map((f) => (
            <li key={f.kind} data-ready-kind={f.kind} className="flex items-start gap-2.5">
              <CircleDot className="mt-0.5 size-4 shrink-0 text-action" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{t(`kinds.${f.kind}`, { count: f.count })}</p>
                {f.what.length > 0 && <p className="text-[14px] text-mute">{list(f)}</p>}
              </div>
              <button type="button" onClick={() => open(f)} className="min-h-11 shrink-0 px-2 text-[14px] font-semibold text-action hover:underline">
                {t(`go.${f.tab}`)}
                <span className="sr-only">: {t(`kinds.${f.kind}`, { count: f.count })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!findings.length && <CircleCheck className="size-5 text-action" aria-hidden />}
    </div>
  );
}
