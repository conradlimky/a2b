"use client";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTrips } from "@/data/hooks";
import { LogoMark, LogoWord } from "@/design/Logo";
import { SkyScene } from "@/design/SkyScene";
import { Drift, SnowCap } from "@/design/SnowCap";
import { fmtDateRange } from "@/lib/format";

export function TripList() {
  const t = useTranslations("home");
  const { data, isPending } = useTrips();
  return (
    <>
      <header className="relative isolate overflow-hidden bg-[var(--s2)] px-[max(5vw,16px)] pt-6 pb-24 text-bandink">
        <div className="absolute inset-0 -z-10">
          <SkyScene seed="home" plain />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="flex items-center gap-3">
            <LogoMark size={56} />
            <LogoWord height={56} live />
          </h1>
          <Tooltip>
            <TooltipTrigger asChild>
              {/* disabled buttons don't fire pointer events; the span keeps the tooltip working */}
              <span tabIndex={0}>
                <Button disabled className="pointer-events-none">
                  <Plus /> {t("newTrip")}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>{t("newTripSoon")}</TooltipContent>
          </Tooltip>
        </div>
        <Drift seed="home" />
      </header>
      <main className="mx-auto w-full max-w-[1240px] px-[max(5vw,16px)] pt-6 pb-16">
        <h2 className="a2b-title mb-3 text-[22px]">{t("yourTrips")}</h2>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-x-3.5 gap-y-7 pt-3">
          {isPending &&
            [0, 1].map((k) => <Skeleton key={k} className="h-40 rounded-[14px]" />)}
          {data?.map((trip) => (
            <Link
              key={trip.id}
              href={`/trips/${trip.id}`}
              className="relative grid gap-2.5 rounded-[14px] border border-line bg-surface p-4 transition-shadow hover:border-action hover:shadow-[0_6px_20px_#0001]"
            >
              <SnowCap seed={trip.id} />
              <h3 className="a2b-title text-[21px] leading-[1.15]">{trip.title}</h3>
              <p className="text-[14px] text-mute">{trip.destinationLabel}</p>
              <p className="num flex flex-wrap gap-x-3 text-[13.5px] text-mute">
                {trip.startDate && <span className="font-semibold text-ink">{fmtDateRange(trip.startDate, trip.endDate)}</span>}
                <span>{t("days", { count: trip.numDays })}</span>
                <span>{t("stops", { count: trip.stopCount })}</span>
                <span>{t("people", { count: trip.memberCount })}</span>
              </p>
            </Link>
          ))}
        </div>
        <p className="mt-8 text-[13px] text-mute">{t("demoData")}</p>
      </main>
    </>
  );
}
