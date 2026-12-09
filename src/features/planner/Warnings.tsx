"use client";
/** Warning chips on a stop and under a day, from the pure rules in domain/warnings. */
import { AlertTriangle, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import type { CityPack } from "@/city-packs";
import type { Item } from "@/domain/types";
import { severity, warningsFor, type Warning } from "@/domain/warnings";
import { cn } from "@/lib/utils";
import { rushWindows } from "@/lib/rush";
import { fmtDuration, fmtHM, weekday } from "@/lib/time";
import type { DayView } from "./derive";
import type { Leg } from "./legs";

export function useWarnings(
  view: DayView,
  items: Item[],
  legs: Map<string, Leg> | undefined,
  city: CityPack | null,
) {
  return useMemo(() => {
    const wd = view.date ? weekday(view.date) : null;
    const workday = wd != null && wd !== 0 && wd !== 6 && !view.holiday;
    return warningsFor({
      items,
      date: view.date,
      travel: new Map(
        [...(legs ?? [])].map(([k, l]) => [
          k,
          {
            seconds: l.route.seconds,
            mode: l.mode,
            estimate: l.route.quality === "estimate",
          },
        ]),
      ),
      sunset: view.sun?.set ?? null,
      rush: workday ? rushWindows(city) : [],
      lastTransit: city?.lastTransit ?? null,
    });
  }, [view.date, view.holiday, view.sun, items, legs, city]);
}

export function useWarningText() {
  const t = useTranslations("warnings");
  return (w: Warning) => {
    switch (w.kind) {
      case "closed":
        return t("closed");
      case "hours":
        return w.hours.entryOnly
          ? t("entry", { close: fmtHM(w.hours.close) })
          : t("hours", {
              open: fmtHM(w.hours.open),
              close: fmtHM(w.hours.close),
            });
      case "overlap":
        return t("overlap", { name: w.with, minutes: w.minutes });
      case "afterDark":
        return t("afterDark", { sunset: fmtHM(w.sunset) });
      case "rush":
        return t("rush", { at: fmtHM(w.at) });
      case "lastTransit":
        return t("lastTransit", { at: fmtHM(w.at) });
      case "travel":
        return t("travel", { time: fmtDuration(Math.round(w.seconds / 60)) });
    }
  };
}

export function WarningChips({
  warnings,
}: {
  warnings: Warning[] | undefined;
}) {
  const text = useWarningText();
  if (!warnings?.length) return null;
  return (
    <>
      {warnings.map((w, k) => {
        const warn = severity(w) === "warn";
        const Icon = warn ? AlertTriangle : Info;
        return (
          <span
            key={k}
            className={cn(
              "inline-flex items-center gap-1",
              warn ? "font-semibold text-warn" : "text-mute",
            )}
            data-warning={w.kind}
          >
            <Icon aria-hidden className="size-3.5" />
            {text(w)}
          </span>
        );
      })}
    </>
  );
}
