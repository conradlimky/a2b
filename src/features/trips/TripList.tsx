"use client";
import { NotificationBell } from "@/features/notifications/Bell";
import { Compass, Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { auth } from "@/data";
import { useTrips } from "@/data/hooks";
import { SkyBand } from "@/features/account/SkyBand";
import { UserMenu } from "@/features/account/UserMenu";
import { NewTripDialog } from "@/features/new-trip/NewTripDialog";
import { useSavedTrips } from "@/features/offline/useSavedTrips";
import { TripCard } from "./TripCard";

export function TripList() {
  const t = useTranslations("home");
  const { data, isPending } = useTrips();
  const { data: saved } = useSavedTrips();
  const newTrip = (
    <NewTripDialog
      trigger={
        <Button className="h-11 px-4 text-[15px]">
          <Plus /> {t("newTrip")}
        </Button>
      }
    />
  );
  return (
    <>
      <SkyBand
        seed="home"
        home
        actions={
          <>
            {newTrip}
            <NotificationBell />
            <UserMenu />
          </>
        }
      />
      <main className="mx-auto w-full max-w-[1240px] px-[max(5vw,16px)] pt-6 pb-16">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="a2b-title text-[22px]">{t("yourTrips")}</h2>
          <Link href="/explore" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-action hover:underline">
            <Compass aria-hidden className="size-4" /> {t("explore")}
          </Link>
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-x-3.5 gap-y-7 pt-3">
          {isPending &&
            [0, 1].map((k) => (
              <Skeleton key={k} className="h-40 rounded-[14px]" />
            ))}
          {data?.map((trip) => (
            <TripCard key={trip.id} trip={trip} savedAt={saved?.get(trip.id)} />
          ))}
        </div>
        {data?.length === 0 && (
          <div className="relative grid max-w-lg gap-3 rounded-[14px] border border-dashed border-line p-6" data-empty-trips>
            <h3 className="text-[18px] font-bold">{t("emptyTitle")}</h3>
            <p className="text-mute">{t("empty")}</p>
            <div className="flex flex-wrap items-center gap-3">
              {newTrip}
              <Link href="/explore" className="inline-flex min-h-11 items-center font-semibold text-action hover:underline">{t("emptyGuides")}</Link>
            </div>
          </div>
        )}
        {auth().kind === "fixture" && (
          <p className="mt-8 text-[13px] text-mute">{t("demoData")}</p>
        )}
      </main>
    </>
  );
}
