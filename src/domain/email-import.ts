/**
 * Email import (M9): match a parsed confirmation to a trip by dates and destination, and turn it
 * into a "Needs review" booking. Used by the paste dialog and the inbound-email webhook.
 */
import type { ParsedReservation } from "@/providers/email/parser";
import { airport } from "@/lib/airports";
import { addDays } from "@/lib/time";
import type { Reservation } from "./types";

export interface TripCandidate {
  id: string;
  title: string;
  destinationLabel: string;
  startDate: string | null;
  endDate: string | null;
}

export interface TripMatch {
  tripId: string;
  dates: boolean;
  destination: boolean;
}

const day = (at: string | null) => (at ? at.slice(0, 10) : null);
const words = (s: string) => s.toLowerCase().split(/[^a-zÀ-￿]+/).filter((w) => w.length > 2);

/** Do the booking's dates touch the trip (a day of slack each side for overnight travel)? */
export function datesFit(p: Pick<ParsedReservation, "startAt" | "endAt">, t: Pick<TripCandidate, "startDate" | "endDate">): boolean {
  const a = day(p.startAt);
  if (!a || !t.startDate || !t.endDate) return false;
  const b = day(p.endAt) ?? a;
  return a <= addDays(t.endDate, 1) && b >= addDays(t.startDate, -1);
}

/** Does the email mention the trip's destination (directly or through an airport code)? */
export function destinationFits(p: ParsedReservation, t: Pick<TripCandidate, "destinationLabel" | "title">, text: string): boolean {
  const places = [airport(p.fromCode)?.city, airport(p.toCode)?.city, p.address, text].filter(Boolean).join(" ").toLowerCase();
  return [...words(t.destinationLabel), ...words(t.title)].some((w) => places.includes(w));
}

/**
 * The trip a booking belongs to: dates must fit; the destination breaks ties. Undated trips match
 * on destination alone. Null when nothing fits.
 */
export function matchTrip(p: ParsedReservation, trips: TripCandidate[], text = ""): TripMatch | null {
  const scored = trips
    .map((t) => {
      const dates = datesFit(p, t);
      const destination = destinationFits(p, t, text);
      const undated = !t.startDate;
      const ok = dates || (undated && destination);
      return { t, dates, destination, ok, score: (dates ? 2 : 0) + (destination ? 1 : 0) };
    })
    .filter((x) => x.ok)
    .sort((a, b) => b.score - a.score || (a.t.startDate ?? "").localeCompare(b.t.startDate ?? ""));
  const best = scored[0];
  return best ? { tripId: best.t.id, dates: best.dates, destination: best.destination } : null;
}

const flightKey = (s: string | null) => (s ?? "").replace(/[\s-]/g, "").toUpperCase();

/** A booking already on the trip that looks like the same one (flight + day, or confirmation code). */
export function sameBooking(p: ParsedReservation, existing: Reservation[]): Reservation | null {
  return (
    existing.find(
      (r) =>
        (p.confirmationNo && r.confirmationNo === p.confirmationNo) ||
        (p.flightNo && flightKey(r.flightNo) === flightKey(p.flightNo) && day(r.startAt) === day(p.startAt)),
    ) ?? null
  );
}

/** The "Needs review" booking for a parsed confirmation. */
export function toReservation(p: ParsedReservation, trip: { id: string; timezone: string }, id: string, subject = ""): Reservation {
  const startTz = p.startTz ?? (p.startAt ? trip.timezone : null);
  return {
    id,
    tripId: trip.id,
    type: p.type,
    title: p.title,
    confirmationNo: p.confirmationNo ?? "",
    providerName: p.providerName ?? "",
    startAt: p.startAt,
    startTz,
    endAt: p.endAt,
    endTz: p.endAt ? (p.endTz ?? startTz) : null,
    lat: null,
    lng: null,
    flightNo: p.flightNo,
    cost: null,
    currency: null,
    status: "needs_review",
    notes: subject ? `From email: ${subject}` : "",
    details: {
      ...(p.fromCode ? { fromCode: p.fromCode } : {}),
      ...(p.toCode ? { toCode: p.toCode } : {}),
      ...(p.address ? { address: p.address } : {}),
    },
  };
}
