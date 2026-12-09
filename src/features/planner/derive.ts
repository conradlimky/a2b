/** Pure view-model for the planner: everything a day card, the hero and the map need, computed once per trip. */
import { cityPackById, type CityPack } from "@/city-packs";
import type {
  Day,
  DayPlan,
  Item,
  List,
  Reservation,
  TripBundle,
} from "@/domain/types";
import { dayColour, listColour } from "@/lib/colour";
import { stopLabels } from "@/lib/labels";
import { bySortKey } from "@/lib/order";
import { sunTimes, type SunDay } from "@/lib/sun";
import { addDays, weekday } from "@/lib/time";
import { staysOn } from "@/domain/reservations";

export interface PlanView {
  plan: DayPlan;
  items: Item[];
  labels: Map<string, string>;
}

export interface DayView {
  day: Day;
  n: number;
  date: string | null;
  colour: string;
  tz: string;
  sun: SunDay | null;
  plans: PlanView[];
  holiday: string | null;
  normal: { hi: number; lo: number; source: string } | null;
  snowChance: number | null;
  /** stays that night (with night n of m) and stays checking out that morning */
  stays: ReturnType<typeof staysOn>;
}

export interface ListView {
  list: List;
  colour: string;
  items: Item[];
}

export interface TripView {
  bundle: TripBundle;
  city: CityPack | null;
  days: DayView[];
  lists: ListView[];
  reservations: Reservation[];
  stopCount: number;
  avgDaylight: number | null;
  coldestNight: number | null;
}

const daysInMonth = (date: string) =>
  new Date(
    Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0),
  ).getUTCDate();

export function deriveTrip(bundle: TripBundle): TripView {
  const { trip } = bundle;
  const city = cityPackById(trip.cityPack);
  const center = trip.center ?? city?.center ?? null;
  const days = bySortKey(bundle.days).map((day, k): DayView => {
    const date =
      day.date ?? (trip.startDate ? addDays(trip.startDate, k) : null);
    const tz = day.timezone ?? trip.timezone;
    const plans = bySortKey(bundle.plans.filter((p) => p.dayId === day.id)).map(
      (plan) => ({
        plan,
        items: bySortKey(bundle.items.filter((i) => i.dayPlanId === plan.id)),
        labels: stopLabels(plan, bundle.items),
      }),
    );
    // primary first, then B, C…
    plans.sort((a, b) => Number(b.plan.isPrimary) - Number(a.plan.isPrimary));
    const month = date ? Number(date.slice(5, 7)) : null;
    const n = month != null ? city?.normals[month]?.[0] : undefined;
    const snow = month != null ? city?.snowDays[month] : undefined;
    return {
      day,
      n: k + 1,
      date,
      colour: dayColour(day),
      tz,
      sun: date && center ? sunTimes(date, center.lat, center.lng, tz) : null,
      plans,
      holiday: (date && city?.holidays[date]) || null,
      normal: n ? { hi: n.hi, lo: n.lo, source: n.source } : null,
      snowChance: date && snow != null ? snow / daysInMonth(date) : null,
      stays: date ? staysOn(bundle.reservations, date) : { sleeping: [], checkOut: [] },
    };
  });
  const lists = bySortKey(bundle.lists).map((list) => ({
    list,
    colour: listColour(list),
    items: bySortKey(bundle.items.filter((i) => i.listId === list.id)),
  }));
  const primaryItems = days.flatMap((d) => d.plans[0]?.items ?? []);
  const suns = days.map((d) => d.sun).filter((s): s is SunDay => !!s);
  const lows = days
    .map((d) => d.normal?.lo)
    .filter((v): v is number => v != null);
  return {
    bundle,
    city,
    days,
    lists,
    reservations: [...bundle.reservations].sort((a, b) =>
      (a.startAt ?? "").localeCompare(b.startAt ?? ""),
    ),
    stopCount: primaryItems.filter((i) => i.type === "place").length,
    avgDaylight: suns.length
      ? suns.reduce((s, x) => s + x.length, 0) / suns.length
      : null,
    coldestNight: lows.length ? Math.min(...lows) : null,
  };
}

/** Is a place closed on this day's weekday? */
export const closedOn = (item: Item, date: string | null) =>
  !!date && item.closedWeekdays.includes(weekday(date));
