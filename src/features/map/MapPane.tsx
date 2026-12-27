"use client";
/** The right pane: the trip as a 3D mini city, or on the street map. Without 3D there's only the street map. */
import { Building2, Map as MapIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { TripView } from "@/features/planner/derive";
import { usePlannerUi } from "@/features/planner/ui-store";
import { hasGraphics } from "@/three/stage";
import { cn } from "@/lib/utils";
import { CityMap } from "@/features/city/CityMap";

const TripMap = dynamic(() => import("./TripMap").then((m) => m.TripMap), { ssr: false, loading: () => <div className="h-full bg-field" /> });

export function MapPane({ view }: { view: TripView }) {
  const t = useTranslations("map");
  const [flat, setFlat] = useState(() => !hasGraphics());
  const wanted = usePlannerUi((s) => s.mapView);
  // a pin is dropped by pointing at real streets
  const dropping = usePlannerUi((s) => !!s.pinDrop);
  const setMapView = usePlannerUi((s) => s.setMapView);
  if (flat) return <TripMap view={view} />;
  const shown = dropping ? "streets" : wanted;
  return (
    <>
      {shown === "city" ? <CityMap view={view} onFail={() => setFlat(true)} /> : <TripMap view={view} />}
      <div role="group" aria-label={t("viewAs")} className="panel-flat absolute bottom-20 [:has([data-addresses])+&]:hidden left-3 z-10 flex gap-0.5 rounded-full p-0.5 min-[900px]:bottom-4">
        {(["city", "streets"] as const).map((v) => {
          const Icon = v === "city" ? Building2 : MapIcon;
          return (
            <button
              key={v}
              type="button"
              aria-pressed={shown === v}
              onClick={() => setMapView(v)}
              className={cn("inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[14px] font-bold", shown === v ? "bg-ink text-bg" : "hover:bg-pop hover:text-pop-ink")}
            >
              <Icon aria-hidden className="size-4" /> {t(v)}
            </button>
          );
        })}
      </div>
    </>
  );
}
