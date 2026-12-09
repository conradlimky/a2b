/**
 * The inbound-email pipeline (M9): import address → person → parser → trip matched by dates and
 * destination → "Needs review" booking. Storage is injected so the flow is tested without a
 * database; `supabaseInboundStore` is the real one.
 */
import { matchTrip, sameBooking, toReservation, type TripCandidate } from "@/domain/email-import";
import type { Reservation } from "@/domain/types";
import { inboundToken } from "@/lib/inbound";
import type { EmailParser } from "@/providers/email";

export interface InboundMessage {
  to: string;
  from: string;
  subject: string;
  text: string;
}

export interface InboundTrip extends TripCandidate {
  timezone: string;
  reservations: Reservation[];
}

export type InboundStatus = "parsed" | "no_booking" | "no_trip" | "failed";

export interface InboundStore {
  userForToken(token: string): Promise<string | null>;
  /** stores the raw email; returns its id */
  recordEmail(userId: string, m: InboundMessage): Promise<string>;
  /** trips the person can edit */
  tripsFor(userId: string): Promise<InboundTrip[]>;
  saveBooking(r: Reservation, emailId: string): Promise<void>;
  finish(emailId: string, status: InboundStatus, parsed: unknown, tripId: string | null): Promise<void>;
}

export interface InboundResult {
  status: InboundStatus | "unknown_address";
  emailId?: string;
  tripId?: string | null;
  bookings: { id: string; title: string; duplicateOf: string | null }[];
}

export const MAX_EMAIL_CHARS = 200_000;

export async function receiveEmail(
  store: InboundStore,
  parser: EmailParser,
  m: InboundMessage,
  newId: () => string = () => crypto.randomUUID(),
): Promise<InboundResult> {
  const token = inboundToken(m.to);
  const userId = token ? await store.userForToken(token) : null;
  if (!userId) return { status: "unknown_address", bookings: [] };
  const msg = { ...m, text: m.text.slice(0, MAX_EMAIL_CHARS) };
  const emailId = await store.recordEmail(userId, msg);
  try {
    const parsed = await parser.parse(msg.text, msg.subject);
    if (!parsed.length) {
      await store.finish(emailId, "no_booking", parsed, null);
      return { status: "no_booking", emailId, bookings: [] };
    }
    const trips = await store.tripsFor(userId);
    const match = matchTrip(parsed[0], trips, `${msg.subject}\n${msg.text}`);
    const trip = match && trips.find((t) => t.id === match.tripId);
    if (!trip) {
      await store.finish(emailId, "no_trip", parsed, null);
      return { status: "no_trip", emailId, tripId: null, bookings: [] };
    }
    const bookings: InboundResult["bookings"] = [];
    for (const p of parsed) {
      const r = toReservation(p, trip, newId(), msg.subject);
      await store.saveBooking(r, emailId);
      bookings.push({ id: r.id, title: r.title, duplicateOf: sameBooking(p, trip.reservations)?.id ?? null });
    }
    await store.finish(emailId, "parsed", parsed, trip.id);
    return { status: "parsed", emailId, tripId: trip.id, bookings };
  } catch (e) {
    await store.finish(emailId, "failed", { error: e instanceof Error ? e.message : String(e) }, null);
    throw e;
  }
}
