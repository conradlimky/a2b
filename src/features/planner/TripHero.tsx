"use client";
import type { ReactNode } from "react";
import { NotificationBell } from "@/features/notifications/Bell";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { LogoMark, LogoWord } from "@/design/Logo";
import { UserMenu } from "@/features/account/UserMenu";
import { PresenceBar } from "@/features/live/PresenceBar";
import { SkyScene } from "@/design/SkyScene";
import { Drift } from "@/design/SnowCap";
import { fmtDateRange, fmtDeg } from "@/lib/format";
import { daysBetween, fmtDuration } from "@/lib/time";
import type { TripView } from "./derive";

/** Today as a calendar date in the trip's zone. */
const todayIn = (tz: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());

/** `shared` = the read-only page behind a share link (no account menu, no presence). */
export function TripHero({ view, shared = false, badge }: { view: TripView; shared?: boolean; badge?: ReactNode }) {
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
  glance.push([String(view.days.length), t("glance.days")]);
  glance.push([String(view.stopCount), t("glance.stops")]);
  if (view.avgDaylight)
    glance.push([
      fmtDuration(Math.round(view.avgDaylight)).replace(" min", ""),
      t("glance.daylight"),
    ]);
  if (view.coldestNight != null)
    glance.push([fmtDeg(view.coldestNight), t("glance.coldest")]);

  return (
    <header className="relative isolate overflow-hidden print:hidden bg-[var(--s2)] px-[max(3vw,16px)] pt-3.5 pb-28 text-bandink">
      <div className="absolute inset-0 -z-10">
        {/* numbered apartment blocks are a Seoul motif; other cities get the plain ridge */}
        <SkyScene seed={trip.id} plain={trip.cityPack !== "seoul"} />
      </div>
      <div className="flex items-center gap-1.5">
        <Link
          href="/"
          aria-label={t("allTrips")}
          className="grid size-10 place-items-center rounded-lg hover:bg-white/15"
        >
          <LogoMark size={30} />
        </Link>
        <LogoWord height={30} live />
        <div className="ml-auto flex items-center gap-2">
          {badge ? (
            badge
          ) : shared ? (
            <span className="rounded-full bg-white/20 px-3 py-1 text-[13px] font-semibold">{t("sharedView")}</span>
          ) : (
            <>
              <PresenceBar className="flex items-center" />
              <NotificationBell />
              <UserMenu />
            </>
          )}
        </div>
      </div>
      <h1 className="a2b-title mt-3 mb-1.5 text-[clamp(34px,4.4vw,58px)] leading-[1.02] text-balance [text-shadow:0_2px_18px_#0006]">
        {trip.title}
      </h1>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-bandmute">
        <span>
          <b className="font-semibold text-bandink">{trip.destinationLabel}</b>
        </span>
        {trip.startDate && (
          <span className="num">
            {fmtDateRange(trip.startDate, trip.endDate)}
          </span>
        )}
        <span>
          {members
            .filter((m) => m.status === "active")
            .map((m) => m.displayName)
            .join(", ")}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-[22px] gap-y-1.5">
        {glance.map(([b, s]) => (
          <div key={s} className="grid leading-[1.1]">
            <b className="num text-[clamp(22px,2.6vw,30px)] font-extrabold tracking-[-0.03em] text-white">
              {b}
            </b>
            <span className="text-[12.5px] text-bandmute">{s}</span>
          </div>
        ))}
      </div>
      <Drift seed={trip.id} />
    </header>
  );
}
