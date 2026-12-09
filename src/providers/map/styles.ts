import type { StyleSpecification } from "maplibre-gl";
import type { MapStyleProvider, MapTheme } from "./types";

/** OpenFreeMap: free vector tiles from OpenStreetMap data, no key, no account. */
export const openFreeMap: MapStyleProvider = {
  id: "openfreemap",
  style: (theme) => `https://tiles.openfreemap.org/styles/${theme === "dark" ? "dark" : "positron"}`,
  offlineCacheAllowed: true,
};

/** Graticule lines every `step` degrees around a centre, as GeoJSON. */
export function graticule(center: { lat: number; lng: number }, span = 1.5, step = 0.05): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  const lat0 = Math.floor((center.lat - span) / step) * step;
  const lng0 = Math.floor((center.lng - span) / step) * step;
  for (let lat = lat0; lat <= center.lat + span; lat += step)
    features.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[center.lng - span, lat], [center.lng + span, lat]] } });
  for (let lng = lng0; lng <= center.lng + span; lng += step)
    features.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[lng, center.lat - span], [lng, center.lat + span]] } });
  return { type: "FeatureCollection", features };
}

/**
 * "Snowfield": the prototype's tile-free fallback. A plain field with a lat/lng grid, so pins,
 * routes and day colours still read when no tiles can load (offline, blocked, or no network).
 */
export function snowfieldStyle(theme: MapTheme, center: { lat: number; lng: number }): StyleSpecification {
  const dark = theme === "dark";
  return {
    version: 8,
    sources: { grid: { type: "geojson", data: graticule(center) } },
    layers: [
      { id: "field", type: "background", paint: { "background-color": dark ? "#10142e" : "#eef1fb" } },
      { id: "grid", type: "line", source: "grid", paint: { "line-color": dark ? "#343c70" : "#a9b2dd", "line-opacity": 0.6, "line-width": 1 } },
    ],
  };
}

export const snowfield = (center: { lat: number; lng: number }): MapStyleProvider => ({
  id: "snowfield",
  style: (theme) => snowfieldStyle(theme, center),
  offlineCacheAllowed: true,
});
