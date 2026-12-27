/**
 * Ready check (M14, D87): what is still open before you leave, worked out from the trip alone.
 * Pure; each finding says where to fix it (a planner tab, and a day to focus when it's about one).
 */
import type { HourWeather } from "@/domain/day-graph";
import { warningsFor } from "@/domain/warnings";
import { packingLists, shoppingLists } from "@/domain/packing";
import { toBook } from "@/domain/reservations";
import type { Checklist } from "@/domain/types";
import type { PlannerTab } from "@/features/planner/ui-store";
import type { TripView } from "@/features/planner/derive";
import { parseHM } from "@/lib/time";

export type ReadyKind =
  | "noDates"
  | "noStays"
  | "noStay"
  | "toBook"
  | "review"
  | "emptyDay"
  | "closed"
  | "hours"
  | "wet"
  | "tickets"
  | "invites"
  | "toPack"
  | "toBuy";

export interface Concern {
  name: string | null;
  n: number | null;
}

export interface ReadyFinding {
  kind: ReadyKind;
  count: number;
  /** what it's about, in trip order: a name, a day number, or both ("Konjiam (Day 8)") */
  what: Concern[];
  tab: PlannerTab;
  /** the first day concerned, to scroll the itinerary to */
  dayId: string | null;
}

/** Ticketed bookings that should have their ticket or confirmation attached. */
const TICKETED = new Set(["flight", "train", "bus", "ferry"]);

/** The live hourly forecast by day id, and the time now on the first day looked at (null = not today). */
export interface Outlook {
  hours: (dayId: string) => HourWeather[] | null;
  nowMin: number | null;
}

/** `from` = the index of the day that is today: what only concerned the days before it is over. */
export function readiness(view: TripView, from = 0, outlook?: Outlook): ReadyFinding[] {
  const { bundle } = view;
  const days = view.days.slice(from);
  const out: ReadyFinding[] = [];
  const add = (kind: ReadyKind, what: Concern[], tab: PlannerTab, dayId: string | null = null, count = what.length) => {
    if (count > 0) out.push({ kind, count, what, tab, dayId });
  };
  const day = (n: number): Concern => ({ name: null, n });
  const named = (name: string): Concern => ({ name, n: null });

  if (!bundle.trip.startDate) add("noDates", [], "overview", null, 1);

  // every night but the last day's needs somewhere to sleep
  const nights = days.slice(0, -1);
  const unslept = nights.filter((d) => d.stays.sleeping.length === 0);
  if (nights.length && !bundle.reservations.some((r) => r.type === "lodging")) add("noStays", [], "log", null, nights.length);
  else add("noStay", unslept.map((d) => day(d.n)), "log", unslept[0]?.day.id ?? null);

  const ahead = new Set(days.flatMap((d) => d.plans.map((p) => p.plan.id)));
  add("toBook", [...new Set(toBook(bundle).filter((i) => ahead.has(i.dayPlanId)).map((i) => i.name))].map(named), "log");
  add("review", bundle.reservations.filter((r) => r.status === "needs_review").map((r) => named(r.title)), "log");

  const empty = days.filter((d) => !d.plans[0]?.items.some((i) => i.type === "place"));
  add("emptyDay", empty.map((d) => day(d.n)), "itinerary", empty[0]?.day.id ?? null);

  // opening days and hours, on each day's main plan (travel times don't matter for these two)
  const closed: (Concern & { dayId: string })[] = [];
  const hours: (Concern & { dayId: string })[] = [];
  const wet: (Concern & { dayId: string })[] = [];
  for (const d of days) {
    const items = d.plans[0]?.items ?? [];
    const w = warningsFor({ items, date: d.date, travel: new Map(), sunset: null, rush: [], lastTransit: null, hours: outlook?.hours(d.day.id) });
    for (const i of items)
      for (const x of w.byItem.get(i.id) ?? []) {
        if (x.kind === "closed") closed.push({ name: i.name, n: d.n, dayId: d.day.id });
        if (x.kind === "hours") hours.push({ name: i.name, n: d.n, dayId: d.day.id });
        const over = i.visited || (d === days[0] && outlook?.nowMin != null && (parseHM(i.startTime) ?? 0) + (i.durationMinutes ?? 30) <= outlook.nowMin);
        if (x.kind === "wet" && !over) wet.push({ name: i.name, n: d.n, dayId: d.day.id });
      }
  }
  add("closed", closed.map(({ name, n }) => ({ name, n })), "itinerary", closed[0]?.dayId ?? null);
  add("hours", hours.map(({ name, n }) => ({ name, n })), "itinerary", hours[0]?.dayId ?? null);
  add("wet", wet.map(({ name, n }) => ({ name, n })), "itinerary", wet[0]?.dayId ?? null);

  const attached = new Set(bundle.attachments.map((a) => a.reservationId));
  const over = (at: string | null) => from > 0 && at != null && at.slice(0, 10) < (days[0].date ?? "");
  add("tickets", bundle.reservations.filter((r) => TICKETED.has(r.type) && !attached.has(r.id) && !over(r.endAt ?? r.startAt)).map((r) => named(r.title)), "log");

  add("invites", bundle.members.filter((m) => m.status === "pending").map((m) => named(m.displayName || m.inviteEmail || "")), "overview");

  const open = (lists: Checklist[]) => lists.flatMap((c) => c.items.filter((i) => !i.done).map((i) => named(i.text)));
  add("toPack", open(packingLists(bundle)), "packing");
  add("toBuy", open(shoppingLists(bundle)), "shopping");
  return out;
}
