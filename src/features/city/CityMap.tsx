"use client";
/** The trip as a mini city (M23): hover, selection, focused day and hidden days are shared with the plan and the street map. */
import { Maximize, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { cityPackAt } from "@/city-packs";
import { countryOfTrip } from "@/country-guides";
import { groundStyle, SECTION } from "@/design/places";
import { AddressList } from "@/features/map/AddressList";
import { mapContent } from "@/features/map/features";
import { Legend } from "@/features/map/Legend";
import { PinList } from "@/features/map/PinList";
import { reveal } from "@/features/map/reveal";
import type { TripView } from "@/features/planner/derive";
import { usePlannerUi } from "@/features/planner/ui-store";
import { useStage } from "@/three/useStage";
import { buildCity, type CityScene } from "./cityScene";
import { cityPlan, type CityStop } from "./layout";
import { inBlossom } from "./models";

export function CityMap({ view, onFail }: { view: TripView; onFail: () => void }) {
  const t = useTranslations("map");
  const box = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const hiddenPlans = usePlannerUi((s) => s.hiddenPlans);
  const hiddenDays = usePlannerUi((s) => s.hiddenDays);
  const hideBookings = usePlannerUi((s) => s.hideBookings);
  const focusDayId = usePlannerUi((s) => s.focusDayId);
  const refit = usePlannerUi((s) => s.refit);
  const hoveredId = usePlannerUi((s) => s.hoveredId);
  const selectedId = usePlannerUi((s) => s.selectedId);
  const tab = usePlannerUi((s) => s.tab);
  const { hover, select, focusDay } = usePlannerUi.getState();
  const [spun, setSpun] = useState(0);
  const content = useMemo(() => mapContent(view, { hiddenPlans, hiddenDays, hideBookings }), [view, hiddenPlans, hiddenDays, hideBookings]);

  // the ground plan depends only on which places there are, not on their order, times or filters
  const stops = useMemo(() => {
    const out: CityStop[] = view.days.flatMap((d) =>
      d.plans.flatMap((p) => p.items.flatMap((i) => (i.type === "place" && i.lat != null && i.lng != null ? [{ id: i.id, name: i.name, kind: i.kind, lat: i.lat, lng: i.lng }] : []))),
    );
    for (const r of view.reservations)
      if (r.lat != null && r.lng != null) out.push({ id: r.id, name: r.title, kind: r.type === "lodging" ? "lodging" : r.type === "flight" || r.type === "train" || r.type === "bus" ? "transit" : "other", lat: r.lat, lng: r.lng });
    return out;
  }, [view]);
  const shape = stops.map((s) => `${s.id}:${s.name}:${s.kind}:${s.lat.toFixed(4)},${s.lng.toFixed(4)}`).sort().join("|");
  // the view is made once its stops' packs are here (useTripView); one that comes later makes a new view, and so a new plan
  const packs = useMemo(() => [...new Set(stops.flatMap((s) => cityPackAt(s)?.id ?? []))].sort().join(), [stops]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const plan = useMemo(() => cityPlan(stops, view.bundle.trip.id, cityPackAt), [shape, packs]);
  const day = view.days[0];
  const snowy = view.coldestNight != null && view.coldestNight < 0;
  const blossom = !snowy && inBlossom(day?.date ? Number(day.date.slice(5, 7)) : null, day?.city?.blossomMonths, day?.city?.country ?? countryOfTrip(view.bundle.trip));
  const build = buildCity(plan, { snowy, blossom });
  const { stage, scene, failed } = useStage<CityScene>(box, build, [shape, snowy, blossom, plan.plots.map((p) => p.model).join()].join("|"));
  useEffect(() => {
    if (failed) onFail();
  }, [failed, onFail]);

  useEffect(() => scene?.show(content), [scene, content]);
  const first = useRef(true);
  useEffect(() => {
    if (!scene) return;
    scene.focus(focusDayId, !first.current);
    first.current = false;
  }, [scene, focusDayId, refit, spun]);
  useEffect(() => {
    if (!scene || !stage) return;
    scene.highlight(hoveredId, selectedId);
    const id = hoveredId ?? selectedId;
    const roof = scene.roof(id ?? "");
    if (!roof || !tip.current) return;
    return stage.pin(tip.current, roof);
  }, [scene, stage, hoveredId, selectedId, content]);

  const shownId = hoveredId ?? selectedId;
  const pin = shownId ? content.stops.find((s) => s.id === shownId) : undefined;
  const name = pin?.label ?? (shownId ? content.bookings.find((b) => b.id === shownId)?.label : undefined);
  const down = useRef<{ x: number; y: number } | null>(null);

  return (
    <div className="ground printed absolute inset-0 overflow-hidden" style={groundStyle(SECTION[tab])}>
      <div
        ref={box}
        role="region"
        aria-label={t("cityLabel")}
        data-city={scene ? "ready" : "loading"}
        data-day={view.days.find((d) => d.day.id === focusDayId)?.n ?? ""}
        className={`absolute inset-0 touch-none ${hoveredId ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"}`}
        onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || e.buttons || !scene) return;
          const id = scene.at(e);
          if (id !== hoveredId) hover(id);
        }}
        onPointerLeave={() => hover(null)}
        onClick={(e) => {
          // the end of a drag isn't a click
          if (!scene || !down.current || Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y) > 6) return;
          const id = scene.at(e);
          select(id);
          if (id) reveal(id);
        }}
      />
      <div ref={tip} className="pointer-events-none absolute top-0 left-0 z-10 w-0" style={{ display: name ? undefined : "none" }} data-city-tip>
        <span className="case-label !-top-[74px] text-[14px]">
          {pin && (
            <span className="num mr-1.5" style={{ color: "inherit" }}>
              {pin.glyph}
            </span>
          )}
          {name}
        </span>
      </div>
      <PinList stops={content.stops} />
      <Legend view={view} />
      <div className="absolute top-3 right-3 z-10 grid gap-2">
        <button type="button" className="knob" aria-label={t("zoomIn")} onClick={() => scene?.zoom(0.7)}>
          <Plus aria-hidden className="size-5" />
        </button>
        <button type="button" className="knob" aria-label={t("zoomOut")} onClick={() => scene?.zoom(1.4)}>
          <Minus aria-hidden className="size-5" />
        </button>
        <button
          type="button"
          className="knob"
          aria-label={t("whole")}
          title={t("whole")}
          onClick={() => {
            focusDay(null);
            setSpun(spun + 1);
          }}
        >
          <Maximize aria-hidden className="size-5" />
        </button>
      </div>
      <AddressList view={view} />
    </div>
  );
}
