/** MapLibre layers for routes. Re-added after every style change. */
import type { GeoJSONSource, Map as MLMap } from "maplibre-gl";
import { routesGeoJson, type MapContent } from "./features";

export function addOverlay(map: MLMap, c: MapContent) {
  if (!map.getSource("a2b-routes")) {
    map.addSource("a2b-routes", {
      type: "geojson",
      data: routesGeoJson(c.routes),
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
  } else {
    (map.getSource("a2b-routes") as GeoJSONSource).setData(
      routesGeoJson(c.routes),
    );
  }
}

