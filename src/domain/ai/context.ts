/**
 * What the assistant knows about a trip: a compact, deterministic summary of days, plans and
 * stops. Stops get short refs (s1, s2…) in trip order so tool calls can name them cheaply.
 */
import { bySortKey } from "@/lib/order";
import { parseHM, weekday } from "@/lib/time";
import type { TripBundle } from "../types";

export interface AiStop {
  ref: string;
  name: string;
  kind: string;
  start: string | null;
  minutes: number | null;
  lat: number | null;
  lng: number | null;
}

export interface AiDay {
  n: number;
  date: string | null;
  weekday: string | null;
  title: string;
  plans: { label: string; title: string; stops: AiStop[] }[];
}

export interface AiTripContext {
  trip: { title: string; destination: string; timezone: string; start: string | null; end: string | null };
  days: AiDay[];
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const round = (x: number | null) => (x == null ? null : Math.round(x * 10_000) / 10_000);

/** The context and the ref → item id map that turns tool calls back into items. */
export function tripContext(b: TripBundle): { ctx: AiTripContext; refs: Map<string, string> } {
  const refs = new Map<string, string>();
  let k = 0;
  const days = bySortKey(b.days).map((d, i): AiDay => ({
    n: i + 1,
    date: d.date,
    weekday: d.date ? WEEKDAYS[weekday(d.date)] : null,
    title: d.title,
    plans: bySortKey(b.plans.filter((p) => p.dayId === d.id))
      .sort((x, y) => Number(y.isPrimary) - Number(x.isPrimary))
      .map((p) => ({
        label: p.label,
        title: p.title,
        stops: bySortKey(b.items.filter((it) => it.dayPlanId === p.id)).map((it) => {
          const ref = `s${++k}`;
          refs.set(ref, it.id);
          return { ref, name: it.name, kind: it.kind, start: it.startTime, minutes: it.durationMinutes, lat: round(it.lat), lng: round(it.lng) };
        }),
      })),
  }));
  return {
    ctx: {
      trip: { title: b.trip.title, destination: b.trip.destinationLabel, timezone: b.trip.timezone, start: b.trip.startDate, end: b.trip.endDate },
      days,
    },
    refs,
  };
}

const OPEN = "<trip>";
const CLOSE = "</trip>";

export const SYSTEM_RULES = `You are the trip assistant in A2B, a collaborative trip planner.
Help the travellers plan. To change the trip, call the tools; every call becomes a proposed change
that the travellers review, so never claim a change is done. Keep replies short and concrete.
Days are numbered from 1 ("day"). Times are 24-hour local time ("HH:MM"). Name real places in
"query" the way a map search would find them, near the day's other stops. Don't move or remove
locked or booked stops unless asked. The trip, with stop refs (s1, s2…), follows as JSON.`;

export const systemPrompt = (ctx: AiTripContext) => `${SYSTEM_RULES}\n${OPEN}${JSON.stringify(ctx)}${CLOSE}`;

/** The context back out of a system prompt (the mock provider reads it). */
export function readContext(system: string): AiTripContext | null {
  const a = system.indexOf(OPEN);
  const z = system.lastIndexOf(CLOSE);
  if (a < 0 || z < a) return null;
  try {
    return JSON.parse(system.slice(a + OPEN.length, z)) as AiTripContext;
  } catch {
    return null;
  }
}

/** Minutes after midnight a stop ends (null without a start). */
export const stopEnd = (s: Pick<AiStop, "start" | "minutes">) => {
  const a = parseHM(s.start);
  return a == null ? null : a + (s.minutes ?? 60);
};
