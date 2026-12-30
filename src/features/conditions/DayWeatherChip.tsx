"use client";
/**
 * The weather in a day card's header: the live forecast when there is one for the date, else the
 * typical weather (the only figures with mock providers, or beyond the 16-day forecast).
 */
import { CloudRain, CloudSnow } from "lucide-react";
import { useTranslations } from "next-intl";
import { Thermo } from "@/design/Thermo";
import type { DayView } from "@/features/planner/derive";
import { fmtDeg } from "@/lib/format";
import { useDayWeather } from "./trip-weather";

export function DayWeatherChip({ view }: { view: Pick<DayView, "day" | "normal" | "snowChance"> & Partial<Pick<DayView, "anyFall">> }) {
  const t = useTranslations("planner");
  const daily = useDayWeather(view.day.id)?.daily;
  // the city's own typical figures come with the trip; anything fetched beats them
  const live = daily && daily.basis !== "normal" ? daily : null;
  const forecast = live?.basis === "forecast";
  const range = live ?? view.normal;
  if (!range) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] text-mute" data-day-weather={forecast ? "forecast" : "normal"}>
      <Thermo lo={range.lo} hi={range.hi} />
      <b className="num font-semibold text-ink">
        {fmtDeg(range.lo)} / {fmtDeg(range.hi)}
      </b>
      {live
        ? live.precipChance != null && (
            <span className="inline-flex items-center gap-1">
              <CloudSnow className="size-3.5" aria-hidden />
              <span className="sr-only">{t("wetChance")}</span> {Math.round(live.precipChance * 100)}%
            </span>
          )
        : view.snowChance != null &&
          (view.anyFall ? (
            <span className="inline-flex items-center gap-1">
              <CloudRain className="size-3.5" aria-hidden />
              <span className="sr-only">{t("wetChance")}</span> {Math.round(view.snowChance * 100)}%
            </span>
          ) : (
            <span>❄ {Math.round(view.snowChance * 100)}%</span>
          ))}
      <span>{t(forecast ? "forecast" : "typical")}</span>
    </span>
  );
}
