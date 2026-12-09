import { KIND_COLOUR } from "@/lib/kinds";
/** Pure: turn the trip view into what the map draws (pins, route lines, list dots, booking pins). */
import type { TripView } from "@/features/planner/derive";
import type { LatLng } from "@/lib/geo";
import type { MapPin, MapRoute } from "@/providers/map/types";

export interface MapContent {
  stops: MapPin[];
  saved: MapPin[];
  bookings: MapPin[];
  routes: MapRoute[];
  /** stops per day, for fitting the map to one day */
  dayPoints: Record<string, LatLng[]>;
}

const ICON: Record<string, MapPin["icon"]> = {
  lodging: "bed",
  flight: "plane",
  train: "train",
  bus: "train",
  car_rental: "car",
};

/** What the reader has switched off (legend toggles, plan eye buttons). */
export interface MapFilters {
  hiddenPlans: Record<string, boolean>;
  hiddenDays: Record<string, boolean>;
  hideSaved: boolean;
  hideBookings: boolean;
}

export function mapContent(view: TripView, filters: Partial<MapFilters> = {}): MapContent {
  const { hiddenPlans = {}, hiddenDays = {}, hideSaved = false, hideBookings = false } = filters;
  const stops: MapPin[] = [];
  const routes: MapRoute[] = [];
  const dayPoints: Record<string, LatLng[]> = {};
  for (const d of view.days) {
    if (hiddenDays[d.day.id] ?? d.day.hiddenOnMap) continue;
    for (const p of d.plans) {
      if (hiddenPlans[p.plan.id] ?? p.plan.hiddenOnMap) continue;
      const path: [number, number][] = [];
      for (const it of p.items) {
        if (it.type !== "place" || it.lat == null || it.lng == null) continue;
        const location = { lat: it.lat, lng: it.lng };
        stops.push({
          id: it.id,
          location,
          variant: "stop",
          colour: d.colour,
          glyph: p.labels.get(it.id) ?? "",
          label: it.name,
          dayId: d.day.id,
        });
        path.push([it.lat, it.lng]);
        (dayPoints[d.day.id] ??= []).push(location);
      }
      if (path.length > 1)
        routes.push({
          id: p.plan.id,
          colour: d.colour,
          path,
          dashed: !p.plan.isPrimary,
          dayId: d.day.id,
        });
    }
  }
  const saved: MapPin[] = hideSaved ? [] : view.lists.flatMap((l) =>
    l.items
      .filter((it) => it.lat != null && it.lng != null)
      .map((it) => ({
        id: it.id,
        location: { lat: it.lat!, lng: it.lng! },
        variant: "saved" as const,
        colour: l.colour,
        kindColour: KIND_COLOUR[it.kind],
        glyph: "",
        label: it.name,
      })),
  );
  const bookings: MapPin[] = hideBookings ? [] : view.reservations
    .filter((r) => r.lat != null && r.lng != null)
    .map((r) => ({
      id: r.id,
      location: { lat: r.lat!, lng: r.lng! },
      variant: "booking" as const,
      colour: "#5f3dc4",
      glyph: "",
      label: r.title,
      icon: ICON[r.type] ?? "ticket",
    }));
  return { stops, saved, bookings, routes, dayPoints };
}

export function routesGeoJson(routes: MapRoute[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: routes.map((r) => ({
      type: "Feature",
      properties: { id: r.id, colour: r.colour, dashed: r.dashed ? 1 : 0, dayId: r.dayId ?? "" },
      geometry: {
        type: "LineString",
        coordinates: r.path.map(([lat, lng]) => [lng, lat]),
      },
    })),
  };
}

export function savedGeoJson(pins: MapPin[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: pins.map((p) => ({
      type: "Feature",
      properties: { id: p.id, colour: p.colour, kindColour: p.kindColour ?? p.colour, label: p.label },
      geometry: {
        type: "Point",
        coordinates: [p.location.lng, p.location.lat],
      },
    })),
  };
}
