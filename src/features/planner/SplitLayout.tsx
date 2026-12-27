"use client";
/**
 * Desktop: plan | resizer | map, width persisted, resizer works with pointer and arrow keys.
 * Phone (< 900 px): one pane at a time with a floating Plan/Map toggle.
 */
import { List, Map as MapIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, type ReactNode } from "react";
import { groundStyle, type Place } from "@/design/places";
import { cn } from "@/lib/utils";
import { PANE_MAX, PANE_MIN, storedPaneWidth, usePlannerUi } from "./ui-store";

export function SplitLayout({
  plan,
  map,
  labels,
  place,
}: {
  plan: ReactNode;
  map: ReactNode;
  /** what the phone's toggle calls the two panes (default Plan / Map) */
  labels?: { plan: string; map: string };
  /** the open section, whose colour tints the plan */
  place: Place;
}) {
  const t = useTranslations("planner");
  const width = usePlannerUi((s) => s.paneWidth);
  const mobileView = usePlannerUi((s) => s.mobileView);
  const { setPaneWidth, setMobileView } = usePlannerUi.getState();
  const drag = useRef<number | null>(null);

  useEffect(() => {
    const w = storedPaneWidth();
    if (w != null) usePlannerUi.setState({ paneWidth: w });
  }, []);

  return (
    <div
      className="relative h-dvh min-[900px]:grid min-[900px]:grid-cols-[var(--pw)_8px_minmax(0,1fr)]"
      style={{ ["--pw" as string]: `${width}%` }}
    >
      <main
        id="main"
        data-pane="plan"
        className={cn(
          // relative: holds its screen-reader-only text, which otherwise makes the whole page scroll
          "tinted relative h-full overflow-y-auto outline-none",
          mobileView === "map" && "max-[899px]:hidden",
        )}
        style={groundStyle(place)}
      >
        {plan}
      </main>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t("resize")}
        aria-valuemin={PANE_MIN}
        aria-valuemax={PANE_MAX}
        aria-valuenow={Math.round(width)}
        tabIndex={0}
        className="hidden cursor-col-resize touch-none bg-line outline-none hover:bg-action focus-visible:bg-action min-[900px]:block"
        onPointerDown={(e) => {
          drag.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current === e.pointerId)
            setPaneWidth((e.clientX / window.innerWidth) * 100);
        }}
        onPointerUp={() => (drag.current = null)}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 2;
          if (e.key === "ArrowLeft") setPaneWidth(width - step);
          else if (e.key === "ArrowRight") setPaneWidth(width + step);
          else if (e.key === "Home") setPaneWidth(PANE_MIN);
          else if (e.key === "End") setPaneWidth(PANE_MAX);
          else return;
          e.preventDefault();
        }}
      />
      <div
        data-pane="map"
        className={cn(
          "relative h-full bg-field",
          mobileView === "plan" && "max-[899px]:hidden",
        )}
      >
        {map}
      </div>
      <button
        type="button"
        onClick={() => setMobileView(mobileView === "plan" ? "map" : "plan")}
        className="fixed bottom-5 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 py-3 font-semibold text-bg shadow-lg min-[900px]:hidden"
      >
        {mobileView === "plan" ? (
          <MapIcon className="size-4" />
        ) : (
          <List className="size-4" />
        )}
        {mobileView === "plan" ? (labels?.map ?? t("showMap")) : (labels?.plan ?? t("showPlan"))}
      </button>
    </div>
  );
}
