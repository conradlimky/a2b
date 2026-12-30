"use client";
/**
 * Conditions tab: the large day graph, its finding and the whole-trip overview (D66); then the
 * trip's extremes and one row per day (temperature range on a shared scale, chance of rain or
 * snow, sun times at the day's own location, a clothing hint, holidays, crowd events); then
 * "Sources and cross-checks", the only place outside route panels that cites sources.
 */
import { CalendarDays, ChevronRight, CloudSnow, Moon, Sun, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { wearFor, type ConditionsSummary } from "@/domain/conditions";
import { fallKind } from "@/domain/day-graph";
import { liveIndex } from "@/domain/today";
import type { TripView } from "@/features/planner/derive";
import { useNow } from "@/features/today/use-now";
import { clock } from "@/lib/display";
import { fmtDay, fmtDeg } from "@/lib/format";
import { fmtDuration } from "@/lib/time";
import { ConditionsGraph } from "./ConditionsGraph";
import { Sources } from "./Sources";
import { TempRange } from "./TempRange";
import { useConditions, type DayConditions } from "./useConditions";

const pct = (v: number) => `${Math.round(v * 100)}%`;

function Tiles({ s, anyFall }: { s: ConditionsSummary; anyFall: boolean }) {
  const t = useTranslations("conditions");
  const tiles = [
    s.coldest && { key: "coldest", value: fmtDeg(s.coldest.lo), note: t("onDay", { n: s.coldest.n }) },
    s.warmest && { key: "warmest", value: fmtDeg(s.warmest.hi), note: t("onDay", { n: s.warmest.n }) },
    s.wetLikely && { key: "wetDays", label: anyFall ? "wetDays" : "snowDays", value: String(s.wetLikely.length), note: s.wetLikely.length ? t("likelyDays", { days: s.wetLikely.join(", "), count: s.wetLikely.length }) : "" },
    s.earliestSunset && { key: "earliestSunset", value: clock(s.earliestSunset.set), note: t("onDay", { n: s.earliestSunset.n }) },
  ].filter((x): x is { key: string; label?: string; value: string; note: string } => !!x);
  return (
    <dl className="grid grid-cols-2 gap-3 @xl:grid-cols-4">
      {tiles.map((x) => (
        <div key={x.key} className="panel-flat p-3" data-tile={x.key}>
          <dt className="text-[13px] text-mute">{t(`tiles.${x.label ?? x.key}`)}</dt>
          <dd className="a2b-title text-[26px] tabular-nums">{x.value}</dd>
          {x.note && <dd className="text-[13px] text-mute">{x.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

function DayRow({ c, scale }: { c: DayConditions; scale: { min: number; max: number } | null }) {
  const t = useTranslations("conditions");
  const { day, weather: w, sun } = c;
  const chance = w?.precipChance;
  return (
    <li className="grid gap-x-4 gap-y-1.5 border-b border-line py-3 @lg:grid-cols-[150px_1fr]" data-conditions-day={day.n}>
      <div>
        <p className="flex items-center gap-2 font-semibold">
          <i className="inline-block size-2.5 rounded-full" style={{ background: day.colour }} aria-hidden />
          {t("day", { n: day.n })}
        </p>
        {day.date && <p className="text-[13px] text-mute">{fmtDay(day.date)}</p>}
      </div>
      <div className="grid min-w-0 gap-1.5">
        {w && scale ? (
          <div className="flex items-center gap-2">
            <TempRange lo={w.lo} hi={w.hi} scale={scale} />
            <span className="w-16 shrink-0 text-[12px] text-mute" data-basis={w.basis}>
              {t(w.basis === "forecast" ? "forecast" : "typical")}
            </span>
          </div>
        ) : (
          <p className="text-[13px] text-mute">{day.date ? t("noWeather") : t("noDate")}</p>
        )}
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          {chance != null && (
            <span className="inline-flex items-center gap-1">
              <CloudSnow className="size-3.5 text-mute" aria-hidden />
              {w?.basis === "past" || w?.wet ? t(w.wet ? "chanceTypicalWet" : "chancePast", { pct: pct(chance), kind: fallKind(w.lo) }) : t(w?.basis === "forecast" ? "chanceForecast" : "chanceTypical", { pct: pct(chance) })}
              {w?.snowCm ? ` · ${t("snowCm", { cm: w.snowCm.toFixed(1) })}` : ""}
            </span>
          )}
          {sun && (
            <span className="inline-flex items-center gap-1" data-sun>
              <Sun className="size-3.5 text-mute" aria-hidden />
              {t("sun", { rise: clock(sun.rise), set: clock(sun.set), length: fmtDuration(Math.round(sun.length)) })}
            </span>
          )}
          {sun && (
            <span className="inline-flex items-center gap-1 text-mute">
              <Moon className="size-3.5" aria-hidden />
              {t("dark", { dusk: clock(sun.dusk) })}
            </span>
          )}
        </p>
        {w && <p className="text-[13px] text-mute" data-wear>{t(`wear.${wearFor(w.lo, w.hi)}`)}</p>}
        {day.holiday && (
          <p className="inline-flex items-center gap-1 text-[13px]" data-holiday>
            <CalendarDays className="size-3.5 text-mute" aria-hidden />
            {t("holiday", { name: day.holiday })}
          </p>
        )}
        {c.events.map((e) => (
          <p key={e.title} className="inline-flex items-start gap-1 text-[13px]" data-event>
            <Users className="mt-0.5 size-3.5 shrink-0 text-mute" aria-hidden />
            <span>
              <b className="font-semibold">{e.title}</b> ({clock(e.from)}–{clock(e.to % 1440)}): {e.detail}
            </span>
          </p>
        ))}
      </div>
    </li>
  );
}

export function Conditions({ view }: { view: TripView }) {
  const t = useTranslations("conditions");
  const c = useConditions(view);
  // during the trip the days still to come are first
  const gone = liveIndex(view.days, useNow()) ?? 0;
  const rows = (days: DayConditions[]) => days.map((d) => <DayRow key={d.day.day.id} c={d} scale={c.scale} />);
  return (
    <section className="@container grid gap-6 px-[max(3vw,14px)] pt-5 pb-24" aria-label={t("title")}>
      <ConditionsGraph view={view} />
      <div className="grid gap-3">
        <Tiles s={c.summary} anyFall={c.anyFall} />
        <ol>{rows(c.days.slice(gone))}</ol>
        {gone > 0 && (
          <details className="group" data-past-days>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold">
              <ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
              {t("pastDays", { count: gone })}
            </summary>
            <ol>{rows(c.days.slice(0, gone))}</ol>
          </details>
        )}
      </div>
      <Sources view={view} weather={c.loading ? null : c.sources} forecast={c.hasForecast} />
    </section>
  );
}
