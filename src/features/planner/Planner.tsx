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
import { Budget } from "@/features/budget/Budget";
import { ExpenseSheet } from "@/features/budget/ExpenseForm";
import { UndoBar } from "@/features/undo/Undo";
import { Checklists } from "@/features/checklists/Checklists";
import { TripLog } from "@/features/triplog/TripLog";
import { Itinerary } from "./Itinerary";
import { SplitLayout } from "./SplitLayout";
import { TripHero } from "./TripHero";
import { usePlannerUi, type PlannerTab } from "./ui-store";
import { TripLive } from "@/features/live/TripLive";
import { ReadOnly } from "./role";
import type { TripView } from "./derive";

// MapLibre touches window and WebGL: client only
const TripMap = dynamic(
  () => import("@/features/map/TripMap").then((m) => m.TripMap),
  { ssr: false, loading: () => <div className="h-full bg-field" /> },
);

const TABS: { id: PlannerTab; milestone?: string }[] = [
  { id: "overview" },
  { id: "itinerary" },
  { id: "log" },
  { id: "budget" },
  { id: "checklists" },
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
  if (isPending) return <PlannerSkeleton />;
  if (!view)
    return (
      <main className="grid min-h-dvh place-items-center p-8 text-center">
        <div>
          <p className="text-[17px]">{t("notFound")}</p>
          <Link href="/" className="mt-3 inline-block font-semibold text-action hover:underline">
            {t("backHome")}
          </Link>
        </div>
      </main>
    );
  return (
    <>
      <TripLive tripId={tripId} />
      <PlannerBody view={view} />
    </>
  );
}

const SHARED_TABS: PlannerTab[] = ["itinerary", "log"];

/** The planner for a loaded trip; `shared` = read-only page behind a share link. */
export function PlannerBody({ view, shared = false }: { view: TripView; shared?: boolean }) {
  const t = useTranslations("planner");
  const stored = usePlannerUi((s) => s.tab);
  const setTab = usePlannerUi((s) => s.setTab);
  const tabs = shared ? TABS.filter((x) => SHARED_TABS.includes(x.id)) : TABS;
  const tab = tabs.some((x) => x.id === stored) ? stored : "itinerary";
  const current = tabs.find((x) => x.id === tab)!;
  return (
    <ReadOnly.Provider value={shared}>
      <SplitLayout
        plan={
          <>
            <TripHero view={view} shared={shared} />
            <div className="sticky top-0 z-10 flex items-center border-b border-line bg-bg px-[max(3vw,10px)]">
            <div role="tablist" aria-label={view.bundle.trip.title} className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto">
              {tabs.map((x) => (
                <button
                  key={x.id}
                  role="tab"
                  type="button"
                  aria-selected={tab === x.id}
                  onClick={(e) => {
                    setTab(x.id);
                    e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
                  }}
                  className={cn(
                    "min-h-11 shrink-0 border-b-[3px] border-transparent px-2.5 pt-3 pb-2.5 font-semibold whitespace-nowrap text-mute",
                    tab === x.id && "border-action text-action",
                  )}
                >
                  {t(`tabs.${x.id}`)}
                </button>
              ))}
            </div>
            {!shared && <UndoBar tripId={view.bundle.trip.id} />}
            </div>
            <ItemDrawer view={view} />
            {!shared && <ExpenseSheet bundle={view.bundle} />}
            <div role="tabpanel">
              {tab === "itinerary" ? (
                <Itinerary view={view} />
              ) : tab === "overview" ? (
                <Overview bundle={view.bundle} />
              ) : tab === "log" ? (
                <TripLog view={view} />
              ) : tab === "budget" ? (
                <Budget bundle={view.bundle} />
              ) : tab === "checklists" ? (
                <Checklists bundle={view.bundle} />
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
    </ReadOnly.Provider>
  );
}
