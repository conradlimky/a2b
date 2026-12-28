"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useMemo, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useProfile, useTrip } from "@/data/hooks";
import { cn } from "@/lib/utils";
import { DEFAULT_DISPLAY, setDisplay } from "@/lib/display";
import { fmtDateRange } from "@/lib/format";
import { deriveTrip } from "./derive";
import { Overview } from "@/features/overview/Overview";
import { ItemDrawer } from "@/features/places/ItemDrawer";
import { Budget } from "@/features/budget/Budget";
import { ExpenseSheet } from "@/features/budget/ExpenseForm";
import { MoneyRates } from "@/features/budget/MoneyText";
import { Find } from "@/features/find/Find";
import { UndoBar } from "@/features/undo/Undo";
import { Assistant } from "@/features/assistant/Assistant";
import { Conditions } from "@/features/conditions/Conditions";
import { TripWeather } from "@/features/conditions/trip-weather";
import { Packing } from "@/features/packing/Packing";
import { Shopping } from "@/features/shopping/Shopping";
import { TripLog } from "@/features/triplog/TripLog";
import { JournalTab } from "@/features/journal/JournalTab";
import { Today } from "@/features/today/Today";
import { useOpenOnToday } from "@/features/today/open-on-today";
import { Itinerary } from "./Itinerary";
import { SplitLayout } from "./SplitLayout";
import { TripHero } from "./TripHero";
import { SHARED_TABS, TABS } from "./tabs";
import { usePlannerUi } from "./ui-store";
import { CaseMenu } from "@/features/suitcase/CaseMenu";
import { followHistory } from "@/features/suitcase/history";
import { PageCard } from "@/design/PageHead";
import { groundStyle, PAGE, SECTION } from "@/design/places";
import { TripLive } from "@/features/live/TripLive";
import { ReadOnly } from "./role";
import type { TripView } from "./derive";

// WebGL: client only
const MapPane = dynamic(
  () => import("@/features/map/MapPane").then((m) => m.MapPane),
  { ssr: false, loading: () => <div className="h-full bg-field" /> },
);

const PackPane = dynamic(() => import("@/features/packing/PackPane").then((m) => m.PackPane), { ssr: false, loading: () => <div className="h-full bg-field" /> });

const CartPane = dynamic(() => import("@/features/shopping/CartPane").then((m) => m.CartPane), { ssr: false, loading: () => <div className="h-full bg-field" /> });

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
  const profile = useProfile().data;
  const { units, timeFormat } = profile ?? DEFAULT_DISPLAY;
  setDisplay({ units, timeFormat });
  if (isPending) return <PlannerSkeleton />;
  if (!view)
    return (
      <PageCard place={PAGE.lost}>
        <div>
          <p className="text-[17px]">{t("notFound")}</p>
          <Link href="/" className="mt-3 inline-block font-semibold text-action hover:underline">
            {t("backHome")}
          </Link>
        </div>
      </PageCard>
    );
  return (
    <>
      <TripLive tripId={tripId} />
      <PlannerBody key={units + timeFormat} view={view} />
    </>
  );
}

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
  const caseOpen = usePlannerUi((s) => s.caseOpen) && !shared;
  useOpenOnToday(view, shared);
  const tripId = view.bundle.trip.id;
  useEffect(() => (shared ? undefined : followHistory(tripId)), [tripId, shared]);
  // the map goes to the day of the stop being looked at
  const detailsId = usePlannerUi((s) => s.detailsId);
  useEffect(() => {
    const day = detailsId && view.days.find((d) => d.plans.some((p) => p.items.some((i) => i.id === detailsId)));
    if (day) usePlannerUi.getState().focusDay(day.day.id);
  }, [detailsId, view]);
  // coming from the case or turning the tablet, the section's tab may be out of sight
  useEffect(() => {
    const el = caseOpen ? null : document.getElementById(`tab-${tab}`);
    if (!el) return;
    const ro = new ResizeObserver(() => el.scrollIntoView({ block: "nearest", inline: "center" }));
    ro.observe(el.parentElement!);
    return () => ro.disconnect();
  }, [caseOpen, tab]);
  // each section starts at its top, with the tabs still in view
  useLayoutEffect(() => {
    const pane = document.getElementById("main");
    const hero = pane?.querySelector("header");
    if (pane && hero) pane.scrollTop = Math.min(pane.scrollTop, hero.offsetHeight);
  }, [tab]);
  if (caseOpen) return <CaseMenu view={view} />;
  return (
    <ReadOnly.Provider value={shared}>
      <MoneyRates trip={view.bundle.trip}>
      <TripWeather view={view}>
      <SplitLayout
        place={SECTION[tab]}
        plan={
          <>
            <TripHero view={view} tab={tab} shared={shared} badge={badge} />
            <div className="hidden px-1 pb-2 print:block" data-print-header>
              <h1 className="text-[22px] font-bold">{view.bundle.trip.title}</h1>
              <p className="text-mute">{[view.bundle.trip.destinationLabel, fmtDateRange(view.bundle.trip.startDate, view.bundle.trip.endDate)].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="sticky top-0 z-10 flex items-center gap-1 border-y-[2.5px] border-edge bg-surface px-2.5 print:hidden">
            <div role="tablist" aria-label={view.bundle.trip.title} className="flex min-w-0 flex-1 gap-0.5 fade-ends overflow-x-auto py-1.5 [scrollbar-width:none]"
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
              {tabs.map(({ icon: Icon, ...x }) => (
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
                    "grid min-h-12 min-w-[50px] shrink-0 justify-items-center gap-0.5 rounded-2xl border-[2.5px] border-transparent px-1 py-1 text-[11.5px] leading-tight font-bold whitespace-nowrap",
                    tab === x.id ? "ground border-edge" : "text-ink hover:bg-pop hover:text-pop-ink",
                  )}
                  style={tab === x.id ? groundStyle(SECTION[x.id]) : undefined}
                >
                  <Icon aria-hidden className="size-5" />
                  {t(`tabs.${x.id}`)}
                </button>
              ))}
            </div>
            {!shared && <Find view={view} />}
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
              ) : tab === "packing" ? (
                <Packing bundle={view.bundle} />
              ) : tab === "shopping" ? (
                <Shopping view={view} />
              ) : tab === "journal" ? (
                <JournalTab view={view} />
              ) : (
                <Conditions view={view} />
              )}
            </div>
          </>
        }
        map={tab === "packing" ? <PackPane bundle={view.bundle} /> : tab === "shopping" ? <CartPane view={view} /> : <MapPane view={view} />}
        labels={tab === "packing" || tab === "shopping" ? { plan: t("showList"), map: t(tab === "packing" ? "showCase" : "showCart") } : undefined}
      />
      </TripWeather>
      </MoneyRates>
    </ReadOnly.Provider>
  );
}
