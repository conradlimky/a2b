"use client";
/**
 * Top of the Conditions tab (D66): the large day graph with a day picker and its own mode,
 * the day's one-line finding, and the whole-trip overview (one row per day, click to pick).
 */
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { NativeSelect } from "@/components/form";
import { dayModel, finding, GRAPH_FROM, GRAPH_TO, type DayModel, type GraphMode } from "@/domain/day-graph";
import { rushCount, rushQuorum, spots } from "@/domain/traffic";
import { DayGraph, ModeSwitch } from "@/features/graph/DayGraph";
import { useGraphStore } from "@/features/graph/graph-store";
import { useGraphText } from "@/features/graph/text";
import { liveIndex } from "@/domain/today";
import { useNow } from "@/features/today/use-now";
import type { DayView, TripView } from "@/features/planner/derive";
import { fmtDay } from "@/lib/format";
import { skyColour, tempColour } from "@/lib/sky";
import { altitudeAt } from "@/lib/sun";
import { parseHM } from "@/lib/time";
import { cn } from "@/lib/utils";
import { anyFall } from "@/providers/weather";
import { useTripWeather } from "./trip-weather";

const X = (m: number) => ((m - GRAPH_FROM) / (GRAPH_TO - GRAPH_FROM)) * 100;

/** CSS gradient for one overview row in the current mode. */
function rowGradient(M: DayModel, mode: GraphMode): string {
  const stops: string[] = [];
  for (let m = GRAPH_FROM; m <= GRAPH_TO; m += 20) {
    let c = "var(--sunk)";
    if (mode === "weather" && M.sun) c = skyColour(altitudeAt(M.sun, m));
    else if (mode === "temp") {
      const v = M.temp(m);
      if (v != null) c = tempColour(v);
    } else if (M.events.some((e) => e.from <= m && m < e.to)) c = "var(--event-fill)";
    else if (M.city && !M.quiet) {
      const n = rushCount(M.city, m);
      c = n >= rushQuorum(M.city) ? "var(--rush)" : n ? "color-mix(in oklab, var(--rush) 40%, var(--sunk))" : "var(--sunk)";
    }
    stops.push(`${c} ${X(m).toFixed(1)}%`);
  }
  return `linear-gradient(to right, ${stops.join(", ")})`;
}

export function ConditionsGraph({ view }: { view: TripView }) {
  const t = useTranslations("graph");
  const say = useGraphText();
  const mode = useGraphStore((s) => s.conditions);
  const { byDay } = useTripWeather();
  const dated = view.days.filter((d) => d.date);
  const live = liveIndex(dated, useNow());
  const [picked, setPicked] = useState<string | null>(null);
  const day: DayView | undefined = dated.find((d) => d.day.id === picked) ?? dated[live ?? 0];
  const models = useMemo(
    () =>
      dated.map((d) => {
        const w = byDay.get(d.day.id);
        return {
          d,
          M: dayModel({
            date: d.date,
            sun: w?.sun ?? d.sun,
            city: w ? w.city : d.city,
            normal: w?.daily ? { hi: w.daily.hi, lo: w.daily.lo } : d.normal,
            snowChance: w?.daily?.precipChance ?? d.snowChance,
            anyFall: w?.daily ? anyFall(w.daily) : d.anyFall && "typical",
            hours: w?.hours ?? null,
            stops: [],
            legs: [],
            near: spots(d.plans[0]?.items ?? []),
          }),
        };
      }),
    [dated, byDay],
  );
  if (!day) return null;
  const M = models.find((x) => x.d === day)!.M;
  const parts = finding(M, mode).map(say);
  return (
    <section aria-label={t("modes." + mode)} className="grid gap-3" data-conditions-graph>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-[14px] font-semibold">
          {t("pickDay")}
          <NativeSelect value={day.day.id} onChange={(e) => setPicked(e.target.value)} className="h-10 w-auto" data-day-picker>
            {dated.map((d) => (
              <option key={d.day.id} value={d.day.id}>
                {`${d.n} · ${fmtDay(d.date!)}`}
              </option>
            ))}
          </NativeSelect>
        </label>
        <span className="ml-auto">
          <ModeSwitch place="conditions" />
        </span>
      </div>
      <DayGraph key={day.day.id} day={day} plan={day.plans[0]} city={day.city} place="conditions" big />
      <p data-finding className="text-[15px] font-semibold">
        {fmtDay(day.date!)}: {parts.join("; ")}
      </p>
      <div role="group" aria-label={t("overviewLabel", { mode: t(`modes.${mode}`) })} data-overview className="grid gap-1">
        <h3 className="text-[13px] font-bold tracking-wide text-mute uppercase">{t("overview")}</h3>
        {models.map(({ d, M: m }) => (
          <button
            key={d.day.id}
            type="button"
            aria-pressed={d === day}
            onClick={() => setPicked(d.day.id)}
            className="grid grid-cols-[88px_1fr] items-center gap-2 rounded-md text-left text-[12.5px] outline-none focus-visible:ring-2 focus-visible:ring-action"
          >
            <span className={cn("num text-mute", d === day && "font-bold text-action")}>{fmtDay(d.date!)}</span>
            <span
              className={cn("relative h-4 rounded-[4px] border border-ink/10", d === day && "ring-2 ring-action")}
              style={{ background: rowGradient(m, mode) }}
            >
              {d.plans[0]?.items.map((it) => {
                const a = parseHM(it.startTime);
                if (a == null || a < GRAPH_FROM || a > GRAPH_TO - 10) return null;
                return <i key={it.id} aria-hidden className="absolute top-1/2 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white" style={{ left: `${X(a)}%`, background: d.colour }} />;
              })}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
