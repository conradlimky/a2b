"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useTrip } from "@/data/hooks";
import { cn } from "@/lib/utils";
import { fmtDateRange } from "@/lib/format";
import { deriveTrip } from "./derive";
import { Overview } from "@/features/overview/Overview";
import { ItemDrawer } from "@/features/places/ItemDrawer";
import { Budget } from "@/features/budget/Budget";
import { ExpenseSheet } from "@/features/budget/ExpenseForm";
import { MoneyRates } from "@/features/budget/MoneyText";
import { UndoBar } from "@/features/undo/Undo";
import { Assistant } from "@/features/assistant/Assistant";
import { Conditions } from "@/features/conditions/Conditions";
import { TripWeather } from "@/features/conditions/trip-weather";
import { Checklists } from "@/features/checklists/Checklists";
import { TripLog } from "@/features/triplog/TripLog";
import { JournalTab } from "@/features/journal/JournalTab";
import { Today } from "@/features/today/Today";
import { useOpenOnToday } from "@/features/today/open-on-today";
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

const TABS: { id: PlannerTab }[] = [
  { id: "overview" },
  { id: "itinerary" },
  { id: "today" },
  { id: "log" },
  { id: "budget" },
  { id: "checklists" },
  { id: "journal" },
  { id: "conditions" },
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

/**
 * The planner for a loaded trip; `shared` = read-only (share link, guide page); `badge` replaces
 * the hero's "Shared view" chip (e.g. the guide's author and "Use this guide").
 */
export function PlannerBody({ view, shared = false, badge }: { view: TripView; shared?: boolean; badge?: ReactNode }) {
  const t = useTranslations("planner");
  const stored = usePlannerUi((s) => s.tab);
  const setTab = usePlannerUi((s) => s.setTab);
  const tabs = shared ? TABS.filter((x) => SHARED_TABS.includes(x.id)) : TABS;
  const tab = tabs.some((x) => x.id === stored) ? stored : "itinerary";
  useOpenOnToday(view, shared);
  return (
    <ReadOnly.Provider value={shared}>
      <MoneyRates trip={view.bundle.trip}>
      <TripWeather view={view}>
      <SplitLayout
        plan={
          <>
            <TripHero view={view} shared={shared} badge={badge} />
            <div className="hidden px-1 pb-2 print:block" data-print-header>
              <h1 className="text-[22px] font-bold">{view.bundle.trip.title}</h1>
              <p className="text-mute">{[view.bundle.trip.destinationLabel, fmtDateRange(view.bundle.trip.startDate, view.bundle.trip.endDate)].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="sticky top-0 z-10 flex items-center border-b border-line bg-bg px-[max(3vw,10px)] print:hidden">
            <div role="tablist" aria-label={view.bundle.trip.title} className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto"
              onKeyDown={(e) => {
                // tab pattern: arrows, Home and End move between tabs and open them
                const i = tabs.findIndex((x) => x.id === tab);
                const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
                if (to == null) return;
                e.preventDefault();
                const next = tabs[(to + tabs.length) % tabs.length];
                setTab(next.id);
                const el = e.currentTarget.querySelector<HTMLElement>(`[data-tab="${next.id}"]`);
                el?.focus();
                el?.scrollIntoView({ block: "nearest", inline: "nearest" });
              }}>
              {tabs.map((x) => (
                <button
                  key={x.id}
                  role="tab"
                  type="button"
                  aria-selected={tab === x.id}
                  tabIndex={tab === x.id ? 0 : -1}
                  data-tab={x.id}
                  id={`tab-${x.id}`}
                  aria-controls="planner-panel"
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
            {!shared && <Assistant view={view} />}
            {!shared && <UndoBar tripId={view.bundle.trip.id} />}
            </div>
            <ItemDrawer view={view} />
            {!shared && <ExpenseSheet bundle={view.bundle} />}
            <div role="tabpanel" id="planner-panel" aria-labelledby={`tab-${tab}`}>
              {tab === "itinerary" ? (
                <Itinerary view={view} />
              ) : tab === "today" ? (
                <Today view={view} />
              ) : tab === "overview" ? (
                <Overview bundle={view.bundle} />
              ) : tab === "log" ? (
                <TripLog view={view} />
              ) : tab === "budget" ? (
                <Budget bundle={view.bundle} />
              ) : tab === "checklists" ? (
                <Checklists bundle={view.bundle} />
              ) : tab === "journal" ? (
                <JournalTab view={view} />
              ) : (
                <Conditions view={view} />
              )}
            </div>
          </>
        }
        map={<TripMap view={view} />}
      />
      </TripWeather>
      </MoneyRates>
    </ReadOnly.Provider>
  );
}
