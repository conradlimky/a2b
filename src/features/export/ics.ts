/**
 * Calendar export (M10, RFC 5545): Plan A's timed stops and the bookings, in UTC so any calendar
 * shows them at the right local time. Stops made from bookings are left out (the booking is in).
 */
import { plainText } from "@/lib/rich";
import type { Reservation } from "@/domain/types";
import type { TripView } from "@/features/planner/derive";
import { parseHM, zonedToUtc } from "@/lib/time";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Folds a content line at 75 octets (continuation lines start with a space). */
export function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

interface Ev {
  uid: string;
  start: number;
  end: number;
  summary: string;
  location?: string;
  description?: string;
  geo?: { lat: number; lng: number };
}

const at = (local: string, tz: string) => zonedToUtc(local.slice(0, 10), local.slice(11, 16), tz);

function bookingEvent(r: Reservation, tripTz: string): Ev | null {
  if (!r.startAt && !r.endAt) return null;
  const start = r.startAt ? at(r.startAt, r.startTz ?? tripTz) : at(r.endAt!, r.endTz ?? tripTz);
  const end = r.endAt && r.startAt ? at(r.endAt, r.endTz ?? r.startTz ?? tripTz) : start + 60 * 60_000;
  return {
    uid: `booking-${r.id}@a2b`,
    start,
    end: Math.max(end, start + 15 * 60_000),
    summary: r.title,
    description: [r.confirmationNo && `Ref. ${r.confirmationNo}`, r.notes].filter(Boolean).join("\n"),
    location: r.details.address,
  };
}

export function tripIcs(v: TripView, now = Date.now()): string {
  const evs: Ev[] = [];
  for (const d of v.days) {
    const a = d.plans[0];
    if (!a || !d.date) continue;
    for (const i of a.items) {
      if (!i.startTime || i.reservationId || parseHM(i.startTime) == null) continue;
      const start = zonedToUtc(d.date, i.startTime, d.tz);
      const label = a.labels.get(i.id);
      evs.push({
        uid: `${i.id}@a2b`,
        start,
        end: start + (i.durationMinutes ?? 60) * 60_000,
        summary: label ? `${label}. ${i.name}` : i.name,
        location: i.address || undefined,
        description: plainText(i.notes) || undefined,
        geo: i.lat != null && i.lng != null ? { lat: i.lat, lng: i.lng } : undefined,
      });
    }
  }
  for (const r of v.reservations) {
    const e = bookingEvent(r, v.bundle.trip.timezone);
    if (e) evs.push(e);
  }
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//A2B//Trip planner//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${esc(v.bundle.trip.title)}`,
    ...evs.flatMap((e) => [
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(e.start)}`,
      `DTEND:${stamp(e.end)}`,
      `SUMMARY:${esc(e.summary)}`,
      ...(e.location ? [`LOCATION:${esc(e.location)}`] : []),
      ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []),
      ...(e.geo ? [`GEO:${e.geo.lat.toFixed(6)};${e.geo.lng.toFixed(6)}`] : []),
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
