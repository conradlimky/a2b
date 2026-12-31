/**
 * Guides (M11): a published, public copy of a trip's plan. Built from an allow-list of fields
 * (no dates, people, costs, bookings or their itinerary entries, links, attachments, comments or
 * emails). Supabase builds the same JSON in SQL (`public.guide_content`); keep the two in step.
 */
import { bySortKey, initialKeys, keyBetween } from "@/lib/order";
import type { Day, DayPlan, Item, ItemKind, ItemType, TravelMode, TripBundle } from "./types";

export interface GuideStop {
  name: string;
  kind: ItemKind;
  type: ItemType;
  lat: number | null;
  lng: number | null;
  address: string;
  startTime: string | null;
  durationMinutes: number | null;
  notes: string;
  travelModeToNext: TravelMode;
  openingHoursText: string;
  closedWeekdays: number[];
  placeRef: string | null;
}
export interface GuidePlan {
  label: string;
  title: string;
  isPrimary: boolean;
  stops: GuideStop[];
}
export interface GuideDay {
  title: string;
  colour: string | null;
  plans: GuidePlan[];
}
export interface GuideContent {
  version: 1;
  title: string;
  description: string;
  destinationLabel: string;
  cityPack: string | null;
  timezone: string;
  center: { lat: number; lng: number } | null;
  days: GuideDay[];
}

/** what a guide of our own is written for; "any" = nothing in it needs a season */
export type Season = "any" | "spring" | "summer" | "autumn" | "winter";

export interface GuideSummary {
  id: string;
  slug: string;
  title: string;
  destinationLabel: string;
  cityPack: string | null;
  authorName: string;
  summary: string;
  dayCount: number;
  stopCount: number;
  publishedAt: string;
  /** only on our own guides */
  season?: Season;
}
export interface Guide extends GuideSummary {
  tripId: string | null;
  content: GuideContent;
}

/** The fields a guide stop may carry: tests check nothing else leaks in. */
export const GUIDE_STOP_KEYS: readonly (keyof GuideStop)[] = [
  "name", "kind", "type", "lat", "lng", "address", "startTime", "durationMinutes", "notes",
  "travelModeToNext", "openingHoursText", "closedWeekdays", "placeRef",
];

const stop = (i: Item): GuideStop => ({
  name: i.name,
  kind: i.kind,
  type: i.type,
  lat: i.lat,
  lng: i.lng,
  address: i.address,
  startTime: i.startTime,
  durationMinutes: i.durationMinutes,
  notes: i.notes,
  travelModeToNext: i.travelModeToNext,
  openingHoursText: i.openingHoursText,
  closedWeekdays: i.closedWeekdays,
  placeRef: i.placeRef,
});

export function buildGuideContent(b: TripBundle): GuideContent {
  const t = b.trip;
  return {
    version: 1,
    title: t.title,
    description: t.description,
    destinationLabel: t.destinationLabel,
    cityPack: t.cityPack,
    timezone: t.timezone,
    center: t.center,
    days: bySortKey(b.days).map((d) => ({
      title: d.title,
      colour: d.colour,
      plans: bySortKey(b.plans.filter((p) => p.dayId === d.id))
        .sort((x, y) => Number(y.isPrimary) - Number(x.isPrimary))
        .map((p) => ({
          label: p.label,
          title: p.title,
          isPrimary: p.isPrimary,
          // booking entries (flights, check-ins) stay private with their bookings
          stops: bySortKey(b.items.filter((i) => i.dayPlanId === p.id && !i.reservationId)).map(stop),
        })),
    })),
  };
}

/** Counted as a trip counts its own: places on each day's main plan. */
export const guideStopCount = (c: GuideContent) =>
  c.days.reduce((n, d) => n + d.plans.filter((p) => p.isPrimary).reduce((m, p) => m + p.stops.filter((s) => s.type === "place").length, 0), 0);

/** "Winter by the Han" + "3f9a2c" → "winter-by-the-han-rng-3f9a2c" */
export function guideSlug(title: string, suffix: string): string {
  const base = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "");
  return `${base || "guide"}-${suffix}`;
}

/** A guide as a read-only, undated trip, so the planner can show it (days, plans, map, legs). */
export function guideBundle(g: Guide): TripBundle {
  const c = g.content;
  const tripId = g.id;
  const days: Day[] = [];
  const plans: DayPlan[] = [];
  const items: Item[] = [];
  const dayKeys = initialKeys(c.days.length);
  c.days.forEach((d, n) => {
    const dk = dayKeys[n];
    const dayId = `${g.id}:d${n}`;
    days.push({ id: dayId, tripId, dayIndex: n, date: null, title: d.title, colour: d.colour, timezone: null, collapsed: false, hiddenOnMap: false, sortKey: dk });
    const planKeys = initialKeys(d.plans.length);
    d.plans.forEach((p, k) => {
      const pk = planKeys[k];
      const planId = `${dayId}:p${k}`;
      plans.push({ id: planId, tripId, dayId, label: p.label, title: p.title, isPrimary: p.isPrimary, hiddenOnMap: false, sortKey: pk });
      const stopKeys = initialKeys(p.stops.length);
      p.stops.forEach((s, j) => {
        const ik = stopKeys[j];
        items.push({
          ...s,
          id: `${planId}:s${j}`, tripId, dayPlanId: planId, placeId: null, approx: false, sortKey: ik,
          notesYdoc: null, cost: null, costCurrency: null, urls: [], bookingStatus: "none", locked: false, visited: false,
          reservationId: null, reservationRole: null,
        });
      });
    });
  });
  return {
    trip: {
      id: tripId, title: c.title, description: c.description, coverPath: null, destinationLabel: c.destinationLabel,
      center: c.center, startDate: null, endDate: null, numDays: c.days.length, timezone: c.timezone, visibility: "public_guide",
      shareToken: null, currency: "USD", homeCurrency: null, homeRate: null, homeRateDate: null, budgetAmount: null, cityPack: c.cityPack,
    },
    members: [],
    days, plans, items,
    reservations: [], attachments: [], comments: [], expenses: [], settlements: [], checklists: [],
  };
}

/**
 * "Use this guide": the guide's plans and stops placed onto a freshly made, undated trip of the
 * same length (day k → day k; Plan A into the day's Plan A, other plans added after it).
 */
export function copyGuideInto(b: TripBundle, g: Guide, newId: () => string): { plans: DayPlan[]; items: Item[] } {
  const src = guideBundle(g);
  const days = bySortKey(b.days);
  const plans: DayPlan[] = [];
  const items: Item[] = [];
  bySortKey(src.days).forEach((sd, k) => {
    const day = days[k];
    const primary = day && b.plans.find((p) => p.dayId === day.id && p.isPrimary);
    if (!day || !primary) return;
    let last = primary.sortKey;
    for (const sp of src.plans.filter((p) => p.dayId === sd.id)) {
      let planId = primary.id;
      if (!sp.isPrimary) {
        last = keyBetween(last, null);
        const np: DayPlan = { ...sp, id: newId(), tripId: b.trip.id, dayId: day.id, sortKey: last };
        plans.push(np);
        planId = np.id;
      }
      for (const i of src.items.filter((x) => x.dayPlanId === sp.id)) items.push({ ...i, id: newId(), tripId: b.trip.id, dayPlanId: planId });
    }
  });
  return { plans, items };
}
