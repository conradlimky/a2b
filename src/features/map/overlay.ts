/** MapLibre layers for routes and list places (clustered). Re-added after every style change. */
import type { GeoJSONSource, Map as MLMap } from "maplibre-gl";
import { LIST_GREY } from "@/lib/colour";
import { routesGeoJson, savedGeoJson, type MapContent } from "./features";

export function addOverlay(map: MLMap, c: MapContent) {
  if (!map.getSource("a2b-routes")) {
    map.addSource("a2b-routes", {
      type: "geojson",
      data: routesGeoJson(c.routes),
    });
    // unscheduled places cluster; day stops never do (their numbers matter)
    map.addSource("a2b-saved", {
      type: "geojson",
      data: savedGeoJson(c.saved),
      cluster: true,
      clusterRadius: 36,
      clusterMaxZoom: 13,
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
      id: "a2b-saved-cluster",
      type: "circle",
      source: "a2b-saved",
      filter: ["has", "point_count"],
      paint: {
        "circle-radius": ["step", ["get", "point_count"], 11, 5, 14, 15, 18],
        "circle-color": LIST_GREY,
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 2.5,
      },
    });
    // counts need the style's glyphs (the offline snowfield has none)
    if (map.getStyle().glyphs)
      map.addLayer({
        id: "a2b-saved-count",
        type: "symbol",
        source: "a2b-saved",
        filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 12, "text-font": ["Noto Sans Bold"] },
        paint: { "text-color": "#ffffff" },
      });
    map.addLayer({
      id: "a2b-saved",
      type: "circle",
      source: "a2b-saved",
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-radius": 6,
        "circle-color": ["get", "kindColour"],
        "circle-stroke-color": ["get", "colour"],
        "circle-stroke-width": 2.5,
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

