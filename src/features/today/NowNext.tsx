"use client";
/** What's on now, what's next and when to leave for it, and "Running late" (D85, D86). */
import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { isFixed, lateAnchor, leaveBy, type ScheduledStop } from "@/domain/today";
import type { Item } from "@/domain/types";
import type { TripView } from "@/features/planner/derive";
import { useRoute, type Leg } from "@/features/planner/legs";
import { usePlannerUi } from "@/features/planner/ui-store";
import { clock } from "@/lib/display";
import { fmtDuration } from "@/lib/time";
import type { DirectionsLinkProvider, NamedPoint } from "@/providers/directions";
import { usePushTimes } from "./push";

interface Props {
  view: TripView;
  stops: ScheduledStop[];
  items: Item[];
  /** the plan with its notes, which move along when the day runs late */
  all: Item[];
  legs: Map<string, Leg> | undefined;
  dir: DirectionsLinkProvider;
  /** where the day started */
  bed: NamedPoint | null;
  editable: boolean;
  nowMin: number;
}

const located = (i: Item): i is Item & { lat: number; lng: number } => i.lat != null && i.lng != null;
const LATE = [15, 30, 60];

export function NowNext({ view, stops, items, all, legs, dir, bed, editable, nowMin }: Props) {
  const t = useTranslations("today");
  const push = usePushTimes(view.bundle.trip.id);
  const [said, setSaid] = useState("");
  const now = stops.find((s) => s.status === "now");
  const next = stops.find((s) => s.status === "next");
  const anchor = lateAnchor(items, nowMin);

  // the leg into the next stop starts at the located stop before it, or at the hotel
  const to = next && located(next.item) ? next.item : null;
  const prev = to ? items.slice(0, items.indexOf(to)).reverse().find(located) : undefined;
  const fromBed = useRoute(prev ? null : bed, to);
  const stopLeg = prev ? legs?.get(prev.id) : undefined;
  const leg = prev ? (stopLeg?.toId === to?.id ? stopLeg : null) : fromBed;
  const from = prev ?? (fromBed && bed);
  const leave = leg && next?.start != null ? leaveBy(next.start, leg.route.seconds) : null;
  const link = to && (from ? dir.url(from, to, leg?.mode ?? "transit") : dir.placeUrl(to));

  const late = (minutes: number) => {
    if (!anchor) return;
    const r = push(all, anchor.id, minutes);
    if (r.ok)
      setSaid(
        [t("pushed", { count: r.updates.length, minutes }), r.stoppedAt && t("keeps", { name: r.stoppedAt.name })].filter(Boolean).join(" "),
      );
  };

  return (
    <section aria-labelledby="today-now" className="grid gap-3 rounded-2xl border-2 border-line p-3" data-now-next>
      <h3 id="today-now" className="sr-only">{t("nowNext")}</h3>
      {now ? (
        <p data-now>
          <span className="font-semibold">{t("nowLabel")}</span> {now.item.name}{" "}
          <span className="text-mute">{t("until", { time: clock(now.end!) })}</span>
        </p>
      ) : null}
      {next ? (
        <div className="grid gap-1" data-next>
          <p>
            <span className="font-semibold">{t("nextLabel")}</span> {next.item.name}{" "}
            <span className="text-mute">{t("at", { time: clock(next.start!) })}</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-3 text-[14px]">
            {leave != null && (
              <span className="inline-flex items-center gap-1" data-leave-by>
                <Clock className="size-3.5 text-mute" aria-hidden />
                {leave > nowMin
                  ? t("leaveBy", { time: clock(leave), wait: fmtDuration(leave - nowMin) })
                  : t("leaveNow", { time: clock(leave) })}
              </span>
            )}
            {link && (
              <a href={link} target="_blank" rel="noreferrer" className="font-semibold text-action hover:underline">
                {t("directions")}
                <span className="sr-only"> ({next.item.name})</span>
              </a>
            )}
          </p>
        </div>
      ) : (
        !now && (
          <p>
            {t("allDone")}{" "}
            <button type="button" className="font-semibold text-action hover:underline" onClick={() => usePlannerUi.getState().setTab("journal")}>
              {t("toJournal")}
            </button>
          </p>
        )
      )}
      {editable && anchor && !isFixed(anchor) && (
        <div className="grid gap-1.5 border-t border-line pt-3">
          <p className="text-[14px] font-semibold">{t("late", { name: anchor.name })}</p>
          <div className="flex flex-wrap gap-2">
            {LATE.map((m) => (
              <button key={m} type="button" onClick={() => late(m)}
                className="min-h-11 rounded-lg border-2 border-line px-3 font-semibold hover:bg-sunk">
                {t("lateBy", { minutes: m })}
              </button>
            ))}
          </div>
        </div>
      )}
      <p aria-live="polite" className="text-[14px] text-mute empty:hidden" data-pushed>{said}</p>
    </section>
  );
}
