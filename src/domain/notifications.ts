/**
 * Notifications (M10, M21): the kinds, per-kind preferences (in the app / by email / push) and the
 * "Trip starts tomorrow" digest. Both backends create the same rows; wording lives in
 * messages/en.json under `notifications.kinds`.
 */
import { bySortKey } from "@/lib/order";
import { addDays, tzOffsetMinutes } from "@/lib/time";
import type { TripBundle } from "./types";

export const NOTIFICATION_KINDS = ["mention", "comment", "joined", "email_booking", "trip_soon"] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];
export type Channel = "inApp" | "email" | "push";
export const CHANNELS: Channel[] = ["inApp", "email", "push"];
export type NotificationPrefs = Record<NotificationKind, Record<Channel, boolean>>;

/** Mirrors `public.notif_default()` in the notifications migration (push follows email). */
export const DEFAULT_PREFS: NotificationPrefs = {
  mention: { inApp: true, email: true, push: true },
  comment: { inApp: true, email: false, push: false },
  joined: { inApp: true, email: false, push: false },
  email_booking: { inApp: true, email: true, push: true },
  trip_soon: { inApp: true, email: true, push: true },
};

/** Stored prefs may be partial or from an older version: fill the gaps with the defaults. */
export function readPrefs(stored: unknown): NotificationPrefs {
  const s = (stored && typeof stored === "object" ? stored : {}) as Record<string, Partial<Record<Channel, unknown>>>;
  return Object.fromEntries(
    NOTIFICATION_KINDS.map((k) => [
      k,
      Object.fromEntries(CHANNELS.map((c) => [c, typeof s[k]?.[c] === "boolean" ? (s[k][c] as boolean) : DEFAULT_PREFS[k][c]])),
    ]),
  ) as NotificationPrefs;
}

export const wants = (prefs: NotificationPrefs, kind: NotificationKind, ch: Channel) => prefs[kind][ch];

export type NotificationPayload = Record<string, string | number | null>;

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  tripId: string | null;
  payload: NotificationPayload;
  createdAt: string;
  readAt: string | null;
}

/** The calendar date at `ms` in `tz`. */
export function dateIn(ms: number, tz: string): string {
  return new Date(ms + tzOffsetMinutes(ms, tz) * 60_000).toISOString().slice(0, 10);
}

/** Does the trip start tomorrow, in the trip's own time zone? */
export const startsTomorrow = (b: TripBundle, now: number) =>
  !!b.trip.startDate && b.trip.startDate === addDays(dateIn(now, b.trip.timezone), 1);

/** One per person per trip start date. */
export const tripSoonKey = (b: TripBundle) => `trip_soon:${b.trip.id}:${b.trip.startDate}`;

/** What the digest says about day 1: Plan A's stops and the bookings that start that day. */
export function tripSoonPayload(b: TripBundle): NotificationPayload {
  const day = bySortKey(b.days)[0];
  const plan = day && b.plans.find((p) => p.dayId === day.id && p.isPrimary);
  const stops = plan ? bySortKey(b.items.filter((i) => i.dayPlanId === plan.id)) : [];
  const first = stops[0];
  const bookings = b.reservations
    .filter((r) => r.startAt?.slice(0, 10) === b.trip.startDate)
    .sort((x, y) => x.startAt!.localeCompare(y.startAt!));
  return {
    trip: b.trip.title,
    date: b.trip.startDate,
    stops: stops.length,
    first: first?.name ?? null,
    firstAt: first?.startTime ?? null,
    bookings: bookings.length,
    booking: bookings[0]?.title ?? null,
  };
}
