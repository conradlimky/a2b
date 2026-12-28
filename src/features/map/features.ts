/** Pure: turn the trip view into what the map draws (pins, route lines, booking pins). */
import type { TripView } from "@/features/planner/derive";
import type { LatLng } from "@/lib/geo";
import type { MapPin, MapRoute } from "@/providers/map/types";

export interface MapContent {
  stops: MapPin[];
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
  hideBookings: boolean;
  /** the way along streets from a stop to the next, where known; a straight line otherwise */
  streets: Record<string, [number, number][]>;
}

export function mapContent(view: TripView, filters: Partial<MapFilters> = {}): MapContent {
  const { hiddenPlans = {}, hiddenDays = {}, hideBookings = false, streets = {} } = filters;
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
          planId: p.plan.id,
        });
        path.push([it.lat, it.lng], ...(streets[it.id] ?? []));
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
  // a booking goes when every trip day it touches is switched off
  const off = (r: TripView["reservations"][number]) => {
    const from = r.startAt?.slice(0, 10);
    const to = r.endAt?.slice(0, 10) ?? from;
    const on = view.days.filter((d) => from && to && d.date && d.date >= from && d.date <= to);
    return on.length > 0 && on.every((d) => hiddenDays[d.day.id] ?? d.day.hiddenOnMap);
  };
  const bookings: MapPin[] = hideBookings ? [] : view.reservations
    .filter((r) => r.lat != null && r.lng != null && !off(r))
    .map((r) => ({
      id: r.id,
      location: { lat: r.lat!, lng: r.lng! },
      variant: "booking" as const,
      colour: "#5f3dc4",
      glyph: "",
      label: r.title,
      icon: ICON[r.type] ?? "ticket",
    }));
  return { stops, bookings, routes, dayPoints };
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
