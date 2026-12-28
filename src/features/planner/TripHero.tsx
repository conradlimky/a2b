"use client";
import type { ReactNode } from "react";
import { NotificationBell } from "@/features/notifications/Bell";
import { Luggage } from "lucide-react";
import { useTranslations } from "next-intl";
import { GroundBar } from "@/design/GroundBar";
import { caseColour, groundStyle, SECTION } from "@/design/places";
import { UserMenu } from "@/features/account/UserMenu";
import { PresenceBar } from "@/features/live/PresenceBar";
import { backToCase } from "@/features/suitcase/history";
import { fmtDateRange, fmtDeg } from "@/lib/format";
import { daysBetween, fmtDuration } from "@/lib/time";
import type { TripView } from "./derive";
import type { PlannerTab } from "./ui-store";

/** Today as a calendar date in the trip's zone. */
const todayIn = (tz: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());

/** `shared` = the read-only page behind a share link (no account menu, no presence). */
export function TripHero({ view, tab, shared = false, badge }: { view: TripView; tab: PlannerTab; shared?: boolean; badge?: ReactNode }) {
  const t = useTranslations("planner");
  const { trip, members } = view.bundle;
  const glance: [string, string][] = [];
  if (trip.startDate) {
    const n = daysBetween(todayIn(trip.timezone), trip.startDate);
    if (n > 0) glance.push([String(n), t("glance.toGo", { count: n })]);
    // during the trip: which day it is
    else if (-n < view.days.length)
      glance.push([`${1 - n}/${view.days.length}`, t("glance.today")]);
  }
  glance.push([String(view.days.length), t("glance.days", { count: view.days.length })]);
  glance.push([String(view.stopCount), t("glance.stops", { count: view.stopCount })]);
  if (view.avgDaylight)
    glance.push([
      fmtDuration(Math.round(view.avgDaylight)).replace(" min", ""),
      t("glance.daylight"),
    ]);
  if (view.coldestNight != null)
    glance.push([fmtDeg(view.coldestNight), t("glance.coldest")]);

  return (
    <header className="ground printed relative print:hidden px-[max(3vw,16px)] pt-3.5 pb-5 transition-colors duration-300" style={groundStyle(SECTION[tab])}>
      <GroundBar label={t("allTrips")} size={36}>
        {badge ? (
          badge
        ) : shared ? (
          <span className="panel-flat rounded-full px-3 py-1 text-[13px] font-bold">{t("sharedView")}</span>
        ) : (
          <>
            <PresenceBar className="flex items-center" />
            <NotificationBell />
            <UserMenu />
          </>
        )}
      </GroundBar>
      <div className="mt-3 flex items-start gap-3">
        {!shared && (
          <button type="button" onClick={backToCase} aria-label={t("openCase")} title={t("openCase")} className="knob mt-0.5 shrink-0 text-white" style={{ background: caseColour(trip.id) }}>
            <Luggage aria-hidden className="size-5" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="a2b-title text-[clamp(27px,3vw,42px)] leading-[1] font-extrabold tracking-[-0.035em] text-balance">{trip.title}</h1>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[14px]">
            <b className="font-bold">{trip.destinationLabel}</b>
            {trip.startDate && <span className="num">{fmtDateRange(trip.startDate, trip.endDate)}</span>}
            <span>
              {members
                .filter((m) => m.status === "active")
                .map((m) => m.displayName)
                .join(", ")}
            </span>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        {glance.map(([b, s]) => (
          <div key={s} className="flex items-baseline gap-1.5">
            <b className="num text-[20px] font-extrabold tracking-[-0.03em]">{b}</b>
            <span className="text-[13px]">{s}</span>
          </div>
        ))}
      </div>
    </header>
  );
}
