/** Words for a booking's times, through a translator so the logic stays testable. */
import { nights, tzCity, zoneSpan } from "@/domain/reservations";
import type { Reservation, ReservationType } from "@/domain/types";
import { clockText } from "@/lib/display";
import { fmtDay } from "@/lib/format";
import { fmtDuration } from "@/lib/time";
import { TRANSPORT } from "./icons";

type T = (key: string, values?: Record<string, string | number>) => string;

/** Which words the two ends use: departs/arrives, check-in/out, pick-up/drop-off, starts/ends. */
export function endWords(type: ReservationType): ["departs", "arrives"] | ["checkIn", "checkOut"] | ["pickUp", "dropOff"] | ["starts", "ends"] {
  if (TRANSPORT.includes(type)) return ["departs", "arrives"];
  if (type === "lodging") return ["checkIn", "checkOut"];
  if (type === "car_rental") return ["pickUp", "dropOff"];
  return ["starts", "ends"];
}

const offset = (n: number) => (n > 0 ? ` +${n}` : n < 0 ? ` −${-n}` : "");

export interface BookingLines {
  /** "Departs 23:40 SIN → arrives 07:15 NRT +1" */
  main: string;
  /** "Fri 2 Apr · 6 h 35 min" */
  detail: string;
  /** "Times are local: Singapore → Tokyo" when the ends differ from the trip's zone */
  zones: string | null;
}

export function describeBooking(r: Reservation, t: T, tripTz: string): BookingLines | null {
  const s = zoneSpan(r, tripTz);
  if (!s) return null;
  const [a, b] = endWords(r.type);
  const at = (time: string | null, place: string) => [clockText(time), place].filter(Boolean).join(" ");
  if (!s.from) {
    // arrival only
    const to = s.to!;
    return { main: t(b, { at: [r.type === "lodging" ? fmtDay(to.date) : null, at(to.time, to.place)].filter(Boolean).join(" ") }),
      detail: r.type === "lodging" ? "" : fmtDay(to.date), zones: zoneNote(r, t, tripTz) };
  }
  if (TRANSPORT.includes(r.type)) {
    const from = t(a, { at: at(s.from.time, s.from.place) });
    const to = s.to ? ` → ${t(`${b}Lower`, { at: at(s.to.time, s.to.place) })}${offset(s.dayOffset)}` : "";
    const detail = [fmtDay(s.from.date), s.minutes != null && s.minutes > 0 ? fmtDuration(s.minutes) : null].filter(Boolean).join(" · ");
    return { main: from + to, detail, zones: zoneNote(r, t, tripTz) };
  }
  const when = (date: string, time: string | null) => [fmtDay(date), clockText(time)].filter(Boolean).join(" ");
  const main = s.to && s.to.date !== s.from.date
    ? `${t(a, { at: when(s.from.date, s.from.time) })} → ${t(b, { at: when(s.to.date, s.to.time) })}`
    : `${when(s.from.date, s.from.time)}${s.to?.time ? `–${clockText(s.to.time)}` : ""}`;
  const n = nights(r).length;
  const detail = r.type === "lodging" && n ? t("nights", { n }) : "";
  return { main, detail, zones: zoneNote(r, t, tripTz) };
}

function zoneNote(r: Reservation, t: T, tripTz: string): string | null {
  const zs = [r.startTz, r.endTz].filter((z): z is string => !!z);
  if (!zs.length || zs.every((z) => z === tripTz)) return null;
  const cities = [...new Set(zs)].map(tzCity);
  return t("localTimes", { zones: cities.join(" → ") });
}
