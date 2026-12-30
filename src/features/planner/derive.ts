/** Pure view-model for the planner: everything a day card, the hero and the map need, computed once per trip. */
import { cityPackAt, cityPackById, tripPackId, type CityPack } from "@/city-packs";
import { dayLocation, normalChance } from "@/domain/conditions";
import type {
  Day,
  DayPlan,
  Item,
  Reservation,
  TripBundle,
} from "@/domain/types";
import { dayColour } from "@/lib/colour";
import { stopLabels } from "@/lib/labels";
import { bySortKey } from "@/lib/order";
import { sunTimes, type SunDay } from "@/lib/sun";
import { addDays } from "@/lib/time";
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
  /** the pack where the day is, else the trip's (D127): its holidays, rush hours, events and last trains */
  city: CityPack | null;
  holiday: string | null;
  normal: { hi: number; lo: number; source: string } | null;
  snowChance: number | null;
  /** `snowChance` counts days with any rain or snow, not only snow (the month has no snowy days to speak of) */
  anyFall: boolean;
  /** stays that night (with night n of m) and stays checking out that morning */
  stays: ReturnType<typeof staysOn>;
}

export interface TripView {
  bundle: TripBundle;
  /** the trip's own city pack; each day has its own `city` */
  city: CityPack | null;
  /** every pack a day of the trip uses, the trip's own first */
  cities: CityPack[];
  days: DayView[];
  reservations: Reservation[];
  stopCount: number;
  avgDaylight: number | null;
  coldestNight: number | null;
}

const daysInMonth = (date: string) =>
  new Date(
    Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0),
  ).getUTCDate();

/** Reads only packs that have been loaded: wait for them first (`useTripView`). */
export function deriveTrip(bundle: TripBundle): TripView {
  const { trip } = bundle;
  const city = cityPackById(tripPackId(trip));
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
    const stays = date ? staysOn(bundle.reservations, date) : { sleeping: [], checkOut: [] };
    const at = dayLocation(plans[0]?.items ?? [], stays.sleeping.map((s) => s.reservation), null);
    const here = (at && cityPackAt(at)) ?? city;
    const n = date ? here?.normals[Number(date.slice(5, 7))]?.[0] : undefined;
    const fall = date && n ? normalChance(n, daysInMonth(date)) : null;
    return {
      day,
      n: k + 1,
      date,
      colour: dayColour(day),
      tz,
      sun: date && center ? sunTimes(date, center.lat, center.lng, tz) : null,
      plans,
      city: here,
      holiday: (date && here?.holidays[date]) || null,
      normal: n ? { hi: n.hi, lo: n.lo, source: n.source } : null,
      snowChance: fall?.chance ?? null,
      anyFall: fall?.anyFall ?? false,
      stays,
    };
  });
  const primaryItems = days.flatMap((d) => d.plans[0]?.items ?? []);
  const suns = days.map((d) => d.sun).filter((s): s is SunDay => !!s);
  const lows = days
    .map((d) => d.normal?.lo)
    .filter((v): v is number => v != null);
  return {
    bundle,
    city,
    cities: [...new Set([city, ...days.map((d) => d.city)])].filter((c): c is CityPack => !!c),
    days,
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
