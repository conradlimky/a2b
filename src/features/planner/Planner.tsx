"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useTrip } from "@/data/hooks";
import { cn } from "@/lib/utils";
import { deriveTrip } from "./derive";
import { Overview } from "@/features/overview/Overview";
import { ItemDrawer } from "@/features/places/ItemDrawer";
import { TripLog } from "@/features/triplog/TripLog";
import { Itinerary } from "./Itinerary";
import { SplitLayout } from "./SplitLayout";
import { TripHero } from "./TripHero";
import { usePlannerUi, type PlannerTab } from "./ui-store";

// MapLibre touches window and WebGL: client only
const TripMap = dynamic(
  () => import("@/features/map/TripMap").then((m) => m.TripMap),
  { ssr: false, loading: () => <div className="h-full bg-field" /> },
);

const TABS: { id: PlannerTab; milestone?: string }[] = [
  { id: "overview" },
  { id: "itinerary" },
  { id: "log" },
  { id: "budget", milestone: "M5" },
  { id: "checklists", milestone: "M6" },
  { id: "conditions", milestone: "M8" },
];

export function PlannerSkeleton() {
  return (
    <div className="grid gap-4 p-6">
      <Skeleton className="h-56 w-full" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

export function Planner({ tripId }: { tripId: string }) {
  const t = useTranslations("planner");
  const { data, isPending } = useTrip(tripId);
  const view = useMemo(() => (data ? deriveTrip(data) : null), [data]);
  const tab = usePlannerUi((s) => s.tab);
  const setTab = usePlannerUi((s) => s.setTab);

  if (isPending) return <PlannerSkeleton />;
  if (!view)
    return (
      <main className="grid min-h-dvh place-items-center p-8 text-center">
        <div>
          <p className="text-[17px]">{t("notFound")}</p>
          <Link
            href="/"
            className="mt-3 inline-block font-semibold text-action hover:underline"
          >
            {t("backHome")}
          </Link>
        </div>
      </main>
    );

  const current = TABS.find((x) => x.id === tab)!;
  return (
    <SplitLayout
      plan={
        <>
          <TripHero view={view} />
          <div
            role="tablist"
            aria-label={view.bundle.trip.title}
            className="sticky top-0 z-10 flex gap-0.5 overflow-x-auto border-b border-line bg-bg px-[max(3vw,10px)]"
          >
            {TABS.map((x) => (
              <button
                key={x.id}
                role="tab"
                type="button"
                aria-selected={tab === x.id}
                onClick={() => setTab(x.id)}
                className={cn(
                  "min-h-11 shrink-0 border-b-[3px] border-transparent px-2.5 pt-3 pb-2.5 font-semibold whitespace-nowrap text-mute",
                  tab === x.id && "border-action text-action",
                )}
              >
                {t(`tabs.${x.id}`)}
              </button>
            ))}
          </div>
          <ItemDrawer view={view} />
          <div role="tabpanel">
            {tab === "itinerary" ? (
              <Itinerary view={view} />
            ) : tab === "overview" ? (
              <Overview bundle={view.bundle} />
            ) : tab === "log" ? (
              <TripLog view={view} />
            ) : (
              <p className="px-[max(3vw,14px)] py-10 text-mute">
                {t("comingIn", { milestone: current.milestone ?? "" })}
              </p>
            )}
          </div>
        </>
      }
      map={<TripMap view={view} />}
    />
  );
}
