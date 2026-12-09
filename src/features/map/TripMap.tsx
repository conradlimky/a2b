"use client";
/**
 * The trip map (MapLibre). Base style from the map provider (OpenFreeMap by default); if tiles
 * can't load it switches to the tile-free "snowfield" so pins and routes still read.
 * Day stops are numbered HTML pins in the day colour; routes are outlined lines; list places
 * are small dots; bookings get icon pins. Hover/select is shared with the plan pane.
 */
import {
  getVersion,
  LngLatBounds,
  Map as MLMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
} from "maplibre-gl";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSun } from "@/design/sun-store";
import type { TripView } from "@/features/planner/derive";
import { usePlannerUi } from "@/features/planner/ui-store";
import { textOn } from "@/lib/colour";
import type { LatLng } from "@/lib/geo";
import { snowfield } from "@/providers/map/styles";
import type { MapTheme } from "@/providers/map/types";
import { providers } from "@/providers/registry";
import {
  mapContent,
  routesGeoJson,
  savedGeoJson,
  type MapContent,
} from "./features";
import { bookingMarkerEl, stopMarkerEl } from "./markers";

const TILE_TIMEOUT_MS = 8000;

// served from public/ (see scripts/copy-maplibre-worker.mjs)
setWorkerUrl(`/maplibre/maplibre-gl-worker.mjs?v=${getVersion()}`);

function addOverlay(map: MLMap, c: MapContent) {
  if (!map.getSource("a2b-routes")) {
    map.addSource("a2b-routes", {
      type: "geojson",
      data: routesGeoJson(c.routes),
    });
    map.addSource("a2b-saved", {
      type: "geojson",
      data: savedGeoJson(c.saved),
    });
    map.addLayer({
      id: "a2b-route-casing",
      type: "line",
      source: "a2b-routes",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": "#ffffff", "line-width": 7, "line-opacity": 0.9 },
    });
    map.addLayer({
      id: "a2b-route",
      type: "line",
      source: "a2b-routes",
      filter: ["==", ["get", "dashed"], 0],
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": ["get", "colour"], "line-width": 4 },
    });
    map.addLayer({
      id: "a2b-route-alt",
      type: "line",
      source: "a2b-routes",
      filter: ["==", ["get", "dashed"], 1],
      layout: { "line-join": "round" },
      paint: {
        "line-color": ["get", "colour"],
        "line-width": 4,
        "line-dasharray": [1.5, 1.2],
      },
    });
    map.addLayer({
      id: "a2b-saved",
      type: "circle",
      source: "a2b-saved",
      paint: {
        "circle-radius": 5,
        "circle-color": ["get", "colour"],
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 1.5,
      },
    });
  } else {
    (map.getSource("a2b-routes") as GeoJSONSource).setData(
      routesGeoJson(c.routes),
    );
    (map.getSource("a2b-saved") as GeoJSONSource).setData(
      savedGeoJson(c.saved),
    );
  }
}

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
  const focusDayId = usePlannerUi((s) => s.focusDayId);
  const content = useMemo(
    () => mapContent(view, hiddenPlans),
    [view, hiddenPlans],
  );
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
    map.on("style.load", () => {
      addOverlay(map, contentRef.current);
      setReady(true);
    });
    map.once("load", () => {
      loaded = true;
      clearTimeout(timer);
      fit(
        map,
        contentRef.current.stops.map((s) => s.location),
      );
    });
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(box.current);
    return () => {
      clearTimeout(timer);
      ro.disconnect();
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

  // overlay data + HTML markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    addOverlay(map, content);
    const { select, hover } = usePlannerUi.getState();
    markers.current.forEach((m) => m.remove());
    markers.current.clear();
    for (const pin of [...content.stops, ...content.bookings]) {
      const el =
        pin.variant === "stop" ? stopMarkerEl(pin) : bookingMarkerEl(pin);
      el.addEventListener("mouseenter", () => hover(pin.id));
      el.addEventListener("mouseleave", () => hover(null));
      el.addEventListener("click", () => {
        select(pin.id);
        document
          .querySelector(`[data-item="${pin.id}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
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
  useEffect(
    () =>
      usePlannerUi.subscribe((s) => {
        markers.current.forEach((m, id) => {
          const el = m.getElement();
          el.classList.toggle("is-hover", s.hoveredId === id);
          el.classList.toggle("is-selected", s.selectedId === id);
        });
      }),
    [],
  );

  useEffect(() => {
    const map = mapRef.current;
    if (map && focusDayId) fit(map, content.dayPoints[focusDayId] ?? []);
  }, [focusDayId, content]);

  return (
    <div className="absolute inset-0">
      {/* maplibre sets position: relative on its container, so size it explicitly */}
      <div
        ref={box}
        role="region"
        aria-label={t("label")}
        style={{ width: "100%", height: "100%" }}
      />
      {fallback && (
        <p className="absolute bottom-3 left-3 max-w-[70%] rounded-md bg-surface/90 px-2.5 py-1.5 text-[12.5px] text-mute shadow">
          {t("fallback")}
        </p>
      )}
      <nav
        aria-label={t("legend")}
        className="absolute top-3 left-3 flex max-w-[calc(100%-70px)] flex-wrap gap-1 rounded-lg bg-surface/90 p-1.5 shadow"
      >
        {view.days.map((d) => (
          <button
            key={d.day.id}
            type="button"
            title={d.date ?? undefined}
            onClick={() => usePlannerUi.getState().focusDay(d.day.id)}
            className="num grid size-6 place-items-center rounded-full text-[11px] font-extrabold"
            style={{ background: d.colour, color: textOn(d.colour) }}
          >
            {d.n}
          </button>
        ))}
      </nav>
    </div>
  );
}
