import type { StyleSpecification } from "maplibre-gl";
import type { LatLng } from "@/lib/geo";

export type MapTheme = "light" | "dark";

/**
 * Base-map provider. The open set renders with MapLibre GL; the Google set (opt-in, later)
 * swaps the renderer for Google Maps JS + Advanced Markers behind the same MapView props.
 */
export interface MapStyleProvider {
  readonly id: string;
  /** a style URL or an inline style object for MapLibre */
  style(theme: MapTheme): string | StyleSpecification;
  /** may tiles be cached for offline use under the provider's terms? */
  offlineCacheAllowed: boolean;
}

/** What the map shows; renderer-agnostic so Google and MapLibre share it. */
export interface MapPin {
  id: string;
  location: LatLng;
  /** "stop" = scheduled (numbered, day colour); "saved" = list place (small dot); "booking" = reservation icon */
  variant: "stop" | "saved" | "booking";
  colour: string;
  glyph: string;
  label: string;
  dayId?: string;
  planId?: string;
  icon?: "bed" | "plane" | "train" | "car" | "ticket";
  /** saved places are coloured by kind (stops always use the day colour, D23) */
  kindColour?: string;
}

export interface MapRoute {
  id: string;
  colour: string;
  path: [number, number][];
  dashed?: boolean;
  dayId?: string;
}
