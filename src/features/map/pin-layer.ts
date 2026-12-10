/**
 * Day stop pins as one MapLibre layer (M20, D95) instead of one HTML marker each: the numbered
 * pin images are drawn here on a canvas when MapLibre first asks for them (the missing-image resolver),
 * so no glyph server is needed and the snowfield fallback shows them too. Hover and selection are
 * feature state (a ring under the pin); hovering a day dims the other days' pins.
 */
import type { ExpressionSpecification, GeoJSONSource, Map as MLMap } from "maplibre-gl";
import { textOn } from "@/lib/colour";
import type { MapPin } from "@/providers/map/types";

export const PIN_SOURCE = "a2b-stops";
export const PIN_LAYER = "a2b-stop-pin";
const RING_LAYER = "a2b-stop-ring";
const PREFIX = "pin|";

export const pinImageId = (colour: string, glyph: string) => `${PREFIX}${colour}|${glyph}`;

export function stopsGeoJson(stops: MapPin[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: stops.map((s, k) => ({
      type: "Feature",
      properties: { id: s.id, img: pinImageId(s.colour, s.glyph), dayId: s.dayId ?? "", order: k },
      geometry: { type: "Point", coordinates: [s.location.lng, s.location.lat] },
    })),
  };
}

/** The pin as pixels: a pill in the day colour with a white edge, its label in the readable ink. */
function drawPin(colour: string, glyph: string, ratio: number) {
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const size = 12 * ratio;
  g.font = `800 ${size}px ${font}`;
  const h = 26 * ratio;
  const w = Math.max(h, Math.ceil(g.measureText(glyph).width) + 12 * ratio);
  const shadow = 3 * ratio;
  c.width = w + shadow * 2;
  c.height = h + shadow * 2;
  g.font = `800 ${size}px ${font}`;
  g.shadowColor = "rgba(0,0,0,0.4)";
  g.shadowBlur = 4 * ratio;
  g.shadowOffsetY = 1 * ratio;
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.roundRect(shadow, shadow, w, h, h / 2);
  g.fill();
  g.shadowColor = "transparent";
  g.fillStyle = colour;
  g.beginPath();
  g.roundRect(shadow + 2 * ratio, shadow + 2 * ratio, w - 4 * ratio, h - 4 * ratio, h / 2 - 2 * ratio);
  g.fill();
  g.fillStyle = textOn(colour);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(glyph, c.width / 2, c.height / 2 + 0.5 * ratio);
  return { width: c.width, height: c.height, data: new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer) };
}

/** Draws pin images on demand; call once per map (the handler survives style changes). */
/**
 * MapLibre 6 asks the resolver before laying out a tile; the old `styleimagemissing` event only
 * fires after that pass (too late: every pin logged "could not be loaded" and drew one frame late).
 */
export function providePinImages(map: MLMap) {
  map.setMissingStyleImageResolver((id) => {
    if (!id.startsWith(PREFIX) || map.hasImage(id)) return;
    const [colour, glyph] = id.slice(PREFIX.length).split("|");
    const ratio = Math.min(3, Math.max(1, Math.round(window.devicePixelRatio || 1)));
    map.addImage(id, drawPin(colour, glyph ?? "", ratio), { pixelRatio: ratio });
  });
}

const flag = (name: string) => ["boolean", ["feature-state", name], false] as ExpressionSpecification;

/** Adds (or updates) the pin source and layers; re-run after every style change. */
export function addPinLayer(map: MLMap, stops: MapPin[], ring: string) {
  const data = stopsGeoJson(stops);
  const src = map.getSource(PIN_SOURCE) as GeoJSONSource | undefined;
  if (src) return src.setData(data);
  map.addSource(PIN_SOURCE, { type: "geojson", data, promoteId: "id" });
  map.addLayer({
    id: RING_LAYER,
    type: "circle",
    source: PIN_SOURCE,
    paint: {
      "circle-radius": ["case", flag("selected"), 18, flag("hover"), 16, 0],
      "circle-color": ring,
      "circle-opacity": ["case", flag("selected"), 0.9, 0.45],
    },
  });
  map.addLayer({
    id: PIN_LAYER,
    type: "symbol",
    source: PIN_SOURCE,
    layout: {
      "icon-image": ["get", "img"],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      // later stops of a day draw over earlier ones, as the HTML pins did
      "symbol-sort-key": ["get", "order"],
    },
    paint: { "icon-opacity": 1 },
  });
}

/** Dims every pin not on `dayId` (null: none dimmed). */
export function dimPinsExcept(map: MLMap, dayId: string | null) {
  if (!map.getLayer(PIN_LAYER)) return;
  map.setPaintProperty(PIN_LAYER, "icon-opacity", dayId ? ["case", ["==", ["get", "dayId"], dayId], 1, 0.35] : 1);
}

/** Moves a hover/selected flag from one pin to another. */
export function movePinFlag(map: MLMap, flagName: "hover" | "selected", from: string | null, to: string | null) {
  if (from === to || !map.getSource(PIN_SOURCE)) return;
  if (from) map.setFeatureState({ source: PIN_SOURCE, id: from }, { [flagName]: false });
  if (to) map.setFeatureState({ source: PIN_SOURCE, id: to }, { [flagName]: true });
}
