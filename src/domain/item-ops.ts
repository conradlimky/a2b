/** Pure item operations shared by both backends: build a new place item, move it, hours text. */
import type { OpeningHours, PlaceDetails } from "@/providers/places/types";
import { bySortKey, keyBetween, keyForIndex } from "@/lib/order";
import type { Item, ItemKind, TravelMode, TripBundle } from "./types";

/** Where an item lives: a day's plan (D60: there are no lists). */
export type Target = { dayPlanId: string };

export interface NewPlace {
  name: string;
  lat: number | null;
  lng: number | null;
  address?: string;
  kind?: ItemKind;
  placeRef?: string | null;
  approx?: boolean;
  urls?: string[];
  openingHoursText?: string;
  closedWeekdays?: number[];
  notes?: string;
}

export type ItemPatch = Partial<
  Pick<Item, "name" | "kind" | "notes" | "notesYdoc" | "address" | "lat" | "lng" | "approx" | "startTime" | "durationMinutes" | "cost" | "costCurrency" | "urls" | "bookingStatus" | "visited" | "locked" | "dayPlanId" | "sortKey" | "travelModeToNext">
>;

const inTarget = (t: Target) => (i: Item) => i.dayPlanId === t.dayPlanId;

/** Sort key that puts a new item at the end of a day plan. */
export function endKey(b: TripBundle, t: Target, except?: string): string {
  const last = bySortKey(b.items.filter((i) => inTarget(t)(i) && i.id !== except)).at(-1);
  return keyBetween(last?.sortKey ?? null, null);
}

export function targetExists(b: TripBundle, t: Target): boolean {
  return b.plans.some((p) => p.id === t.dayPlanId);
}

export function buildPlaceItem(b: TripBundle, t: Target, p: NewPlace, id: string, mode: TravelMode = "transit"): Item {
  return {
    id,
    tripId: b.trip.id,
    dayPlanId: t.dayPlanId,
    type: "place",
    kind: p.kind ?? "other",
    placeId: null,
    placeRef: p.placeRef ?? null,
    name: p.name.trim() || "Dropped pin",
    lat: p.lat,
    lng: p.lng,
    address: p.address ?? "",
    approx: p.approx ?? false,
    sortKey: endKey(b, t),
    startTime: null,
    durationMinutes: null,
    notes: p.notes ?? "",
    notesYdoc: null,
    cost: null,
    costCurrency: null,
    urls: p.urls ?? [],
    bookingStatus: "none",
    travelModeToNext: mode,
    openingHoursText: p.openingHoursText ?? "",
    closedWeekdays: p.closedWeekdays ?? [],
    locked: false,
    visited: false,
    reservationId: null,
    reservationRole: null,
  };
}

/** The same stop again, right after the first: its time, booking and tick stay with the original. */
export function copyItem(b: TripBundle, itemId: string, id: string): Item {
  const item = b.items.find((i) => i.id === itemId)!;
  const plan = bySortKey(b.items.filter(inTarget(item)));
  return {
    ...item,
    id,
    sortKey: keyForIndex(plan, plan.findIndex((i) => i.id === itemId) + 1),
    startTime: null,
    notesYdoc: null,
    bookingStatus: "none",
    locked: false,
    visited: false,
    reservationId: null,
    reservationRole: null,
  };
}

/** The patch that moves an item to the end of another day plan. */
export function moveTo(b: TripBundle, itemId: string, t: Target): ItemPatch {
  return {
    dayPlanId: t.dayPlanId,
    sortKey: endKey(b, t, itemId),
  };
}

const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** "08:00–22:00" when every open day has the same hours, else "" (the drawer shows the full table). */
export function hoursText(h: OpeningHours | null): string {
  if (!h?.periods.length) return "";
  const spans = new Set(h.periods.map((p) => `${hhmm(p.open)}–${hhmm(p.close)}`));
  return spans.size === 1 ? [...spans][0] : "";
}

/** Weekdays (0 = Sunday) with no opening period. */
export function closedDays(h: OpeningHours | null): number[] {
  if (!h?.periods.length) return [];
  const open = new Set(h.periods.map((p) => p.day));
  return [0, 1, 2, 3, 4, 5, 6].filter((d) => !open.has(d));
}

/** A new item from provider details. */
export function placeFromDetails(d: PlaceDetails): NewPlace {
  return {
    name: d.name,
    lat: d.location.lat,
    lng: d.location.lng,
    address: d.address,
    kind: d.kind,
    placeRef: `${d.provider}:${d.providerPlaceId.replace(new RegExp(`^${d.provider}:`), "")}`,
    urls: [d.website, d.mapsUrl].filter((u): u is string => !!u),
    openingHoursText: hoursText(d.openingHours),
    closedWeekdays: closedDays(d.openingHours),
  };
}
