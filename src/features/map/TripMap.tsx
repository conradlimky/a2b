"use client";
/**
 * The trip map (MapLibre). Base style from the map provider (OpenFreeMap by default); if tiles
 * can't load it switches to the tile-free "snowfield" so pins and routes still read.
 * Day stops are numbered pins in the day colour, drawn by MapLibre as one layer (D95); each also
 * has a button in `PinList` for keyboards and screen readers. Routes are outlined lines; bookings
 * get HTML icon pins. Hover/select is shared with the plan pane.
 */
import { AddressList } from "./AddressList";
import {
  getVersion,
  LngLatBounds,
  Map as MLMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type ExpressionSpecification,
} from "maplibre-gl";
import { Crosshair } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAddPlace } from "@/data/hooks";
import { useSun } from "@/design/sun-store";
import type { TripView } from "@/features/planner/derive";
import { usePlannerUi } from "@/features/planner/ui-store";
import type { LatLng } from "@/lib/geo";
import { snowfield } from "@/providers/map/styles";
import type { MapTheme } from "@/providers/map/types";
import { redraws } from "@/dev/redraws";
import { providers } from "@/providers/registry";
import { useStreetPaths } from "@/features/planner/legs";
import { mapContent } from "./features";
import { Legend } from "./Legend";
import { addOverlay } from "./overlay";
import { bookingMarkerEl } from "./markers";
import { addPinLayer, dimPinsExcept, movePinFlag, PIN_LAYER, providePinImages } from "./pin-layer";
import { PinList } from "./PinList";
import { reveal } from "./reveal";

/** A theme colour as MapLibre can read it (the token may be `light-dark(…)`). */
function cssColour(v: string) {
  const probe = document.createElement("span");
  probe.style.color = `var(${v})`;
  document.body.append(probe);
  const c = getComputedStyle(probe).color;
  probe.remove();
  return c || "#d6336c";
}

const TILE_TIMEOUT_MS = 8000;

// served from public/ (see scripts/copy-maplibre-worker.mjs)
setWorkerUrl(`/maplibre/maplibre-gl-worker.mjs?v=${getVersion()}`);

function fit(map: MLMap, pts: LatLng[]) {
  if (!pts.length) return;
  const b = new LngLatBounds();
  pts.forEach((p) => b.extend([p.lng, p.lat]));
  map.fitBounds(b, { padding: 48, maxZoom: 15, duration: 600 });
}

export function TripMap({ view }: { view: TripView }) {
  const t = useTranslations("map");
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const [fallback, setFallback] = useState(false);
  const [ready, setReady] = useState(false);
  const theme: MapTheme = useSun().altitude > -1 ? "light" : "dark";
  const hiddenPlans = usePlannerUi((s) => s.hiddenPlans);
  const hiddenDays = usePlannerUi((s) => s.hiddenDays);
  const hideBookings = usePlannerUi((s) => s.hideBookings);
  const focusDayId = usePlannerUi((s) => s.focusDayId);
  const refit = usePlannerUi((s) => s.refit);
  const streets = useStreetPaths(view);
  const content = useMemo(
    () => mapContent(view, { hiddenPlans, hiddenDays, hideBookings, streets }),
    [view, hiddenPlans, hiddenDays, hideBookings, streets],
  );
  const pinDrop = usePlannerUi((s) => s.pinDrop);
  const addPlace = useAddPlace(view.bundle.trip.id);
  const onMapClick = useRef<((lat: number, lng: number) => void) | null>(null);
  useEffect(() => {
    onMapClick.current = pinDrop
      ? (lat, lng) => {
          const ui = usePlannerUi.getState();
          ui.setPinDrop(null);
          const id = addPlace.add(pinDrop.target, { name: "", lat, lng, kind: "other" });
          ui.setMobileView("plan");
          ui.openDetails(id);
        }
      : null;
  }, [pinDrop, addPlace]);
  const contentRef = useRef(content);
  useEffect(() => {
    contentRef.current = content;
  }, [content]);
  const center = view.city?.center ??
    view.bundle.trip.center ?? { lat: 0, lng: 0 };

  // create once
  useEffect(() => {
    if (!box.current) return;
    const style = providers().mapStyle.style(theme);
    const map = new MLMap({
      container: box.current,
      style,
      center: [center.lng, center.lat],
      zoom: 10,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    const redraw = () => void map.redraw();
    if (process.env.NODE_ENV === "development") redraws.add(redraw);
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    let loaded = false;
    const toSnow = () => {
      if (loaded) return;
      setFallback(true);
      map.setStyle(snowfield(center).style(theme));
    };
    const timer = setTimeout(toSnow, TILE_TIMEOUT_MS);
    map.on("error", (e) => {
      if (
        !loaded &&
        /style|fetch|tile|load/i.test(String(e.error?.message ?? ""))
      )
        toSnow();
    });
    // in pin-drop mode a click anywhere adds a pin
    map.on("click", (e) => onMapClick.current?.(e.lngLat.lat, e.lngLat.lng));
    providePinImages(map);
    const pinId = (e: { features?: { properties: Record<string, unknown> }[] }) => String(e.features?.[0]?.properties.id ?? "");
    map.on("mousemove", PIN_LAYER, (e) => {
      map.getCanvas().style.cursor = "pointer";
      const id = pinId(e);
      if (usePlannerUi.getState().hoveredId !== id) usePlannerUi.getState().hover(id);
    });
    map.on("mouseleave", PIN_LAYER, () => {
      map.getCanvas().style.cursor = "";
      usePlannerUi.getState().hover(null);
    });
    map.on("click", PIN_LAYER, (e) => {
      if (onMapClick.current) return;
      const id = pinId(e);
      usePlannerUi.getState().select(id);
      reveal(id);
    });
    map.on("style.load", () => {
      addOverlay(map, contentRef.current);
      addPinLayer(map, contentRef.current.stops, cssColour("--action"));
      const s = usePlannerUi.getState();
      movePinFlag(map, "hover", null, s.hoveredId);
      movePinFlag(map, "selected", null, s.selectedId);
      setReady(true);
    });
    // for tests and the curious: how many stop pins are drawn right now
    map.on("idle", () => {
      if (box.current && map.getLayer(PIN_LAYER)) box.current.dataset.renderedPins = String(map.queryRenderedFeatures({ layers: [PIN_LAYER] }).length);
    });
    map.once("load", () => {
      loaded = true;
      clearTimeout(timer);
      const { dayPoints, stops } = contentRef.current;
      fit(map, dayPoints[usePlannerUi.getState().focusDayId ?? ""] ?? stops.map((s) => s.location));
    });
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(box.current);
    return () => {
      clearTimeout(timer);
      ro.disconnect();
      redraws.delete(redraw);
      map.remove();
      mapRef.current = null;
    };
    // the map is created once per trip; theme and content changes are applied below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.bundle.trip.id]);

  // theme changes swap the base style; style.load re-adds the overlay
  const firstTheme = useRef(theme);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || theme === firstTheme.current) return;
    firstTheme.current = theme;
    map.setStyle(
      fallback
        ? snowfield(center).style(theme)
        : providers().mapStyle.style(theme),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  // overlay data, the stop pin layer and the (few) booking markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    addOverlay(map, content);
    addPinLayer(map, content.stops, cssColour("--action"));
    const { select, hover } = usePlannerUi.getState();
    markers.current.forEach((m) => m.remove());
    markers.current.clear();
    for (const pin of content.bookings) {
      const el = bookingMarkerEl(pin);
      el.addEventListener("mouseenter", () => hover(pin.id));
      el.addEventListener("mouseleave", () => hover(null));
      el.addEventListener("click", () => {
        select(pin.id);
        reveal(pin.id);
      });
      markers.current.set(
        pin.id,
        new Marker({ element: el })
          .setLngLat([pin.location.lng, pin.location.lat])
          .addTo(map),
      );
    }
  }, [content, ready]);

  // hover/select highlight, kept outside React renders for 300+ pins
  // hovering a day stop dims the other days' pins and routes
  useEffect(
    () =>
      usePlannerUi.subscribe((s, prev) => {
        if (s.hoveredId === prev.hoveredId && s.selectedId === prev.selectedId) return;
        const dayOf = (id: string | null) => (id ? contentRef.current.stops.find((p) => p.id === id)?.dayId : undefined);
        const hoverDay = dayOf(s.hoveredId);
        markers.current.forEach((m, id) => {
          const el = m.getElement();
          el.classList.toggle("is-hover", s.hoveredId === id);
          el.classList.toggle("is-selected", s.selectedId === id);
        });
        const map = mapRef.current;
        if (!map?.getLayer("a2b-route")) return;
        movePinFlag(map, "hover", prev.hoveredId, s.hoveredId);
        movePinFlag(map, "selected", prev.selectedId, s.selectedId);
        // dimming only changes when the hovered day does (moving along one day's rows costs nothing)
        if (hoverDay === dayOf(prev.hoveredId)) return;
        dimPinsExcept(map, hoverDay ?? null);
        const opacity = hoverDay ? ["case", ["==", ["get", "dayId"], hoverDay], 1, 0.25] : 1;
        for (const layer of ["a2b-route", "a2b-route-alt"])
          map.setPaintProperty(layer, "line-opacity", opacity as ExpressionSpecification);
      }),
    [],
  );

  useEffect(() => {
    const map = mapRef.current;
    // only when the day changes (or Focus asks again): an edit or a route that arrives mustn't pull the map back after a pan
    if (map && focusDayId) fit(map, contentRef.current.dayPoints[focusDayId] ?? []);
  }, [focusDayId, refit]);

  return (
    <div className="absolute inset-0">
      {/* maplibre sets position: relative on its container, so size it explicitly */}
      <div
        ref={box}
        data-pin-drop={pinDrop ? "" : undefined}
        className="data-pin-drop:[&_canvas]:cursor-crosshair!"
        role="region"
        aria-label={t("label")}
        style={{ width: "100%", height: "100%" }}
      />
      {pinDrop && (
        <div role="status" className="absolute inset-x-3 bottom-10 mx-auto flex max-w-md items-center gap-3 rounded-lg bg-ink px-3 py-2 text-[14px] text-bg shadow-lg">
          <Crosshair aria-hidden className="size-4 shrink-0" />
          <span className="flex-1">{t("dropHint", { target: pinDrop.label })}</span>
          <button type="button" className="min-h-9 rounded-md px-2 font-semibold underline" onClick={() => usePlannerUi.getState().setPinDrop(null)}>
            {t("cancel")}
          </button>
        </div>
      )}
      {fallback && (
        <p className="absolute bottom-3 left-3 max-w-[70%] rounded-md bg-surface/90 px-2.5 py-1.5 text-[12.5px] text-mute shadow">
          {t("fallback")}
        </p>
      )}
      <PinList stops={content.stops} />
      <Legend view={view} />
      <AddressList view={view} />
    </div>
  );
}
