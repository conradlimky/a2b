"use client";
import { NotificationBell } from "@/features/notifications/Bell";
import { Plus } from "lucide-react";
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
        <h2 className="a2b-title mb-3 text-[22px]">{t("yourTrips")}</h2>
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
          <p className="mt-2 max-w-md text-mute">{t("empty")}</p>
        )}
        {auth().kind === "fixture" && (
          <p className="mt-8 text-[13px] text-mute">{t("demoData")}</p>
        )}
      </main>
    </>
  );
}
