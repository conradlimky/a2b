/** The booking form's editable copy of a reservation (all strings), and turning it back into one. */
import { isCurrency, parseAmount } from "@/domain/budget";
import { instant } from "@/domain/reservations";
import type { Item, Reservation, ReservationType, TripBundle } from "@/domain/types";
import { addDays, isValidTz } from "@/lib/time";
import { TRANSPORT } from "./icons";

export interface Draft {
  type: ReservationType;
  title: string;
  confirmationNo: string;
  providerName: string;
  flightNo: string;
  fromCode: string;
  fromName: string;
  toCode: string;
  toName: string;
  address: string;
  startDate: string;
  startTime: string;
  startTz: string;
  endDate: string;
  endTime: string;
  endTz: string;
  guests: string;
  seats: string;
  cost: string;
  currency: string;
  status: Reservation["status"];
  notes: string;
  onItinerary: boolean;
}

const d = (wall: string | null) => (wall ? wall.slice(0, 10) : "");
const hm = (wall: string | null) => (wall && wall.length >= 16 ? wall.slice(11, 16) : "");

export function toDraft(r: Reservation, onItinerary: boolean, tripTz: string): Draft {
  return {
    type: r.type,
    title: r.title,
    confirmationNo: r.confirmationNo,
    providerName: r.providerName,
    flightNo: r.flightNo ?? "",
    fromCode: r.details.fromCode ?? "",
    fromName: r.details.fromName ?? "",
    toCode: r.details.toCode ?? "",
    toName: r.details.toName ?? "",
    address: r.details.address ?? "",
    startDate: d(r.startAt),
    startTime: hm(r.startAt),
    startTz: r.startTz ?? tripTz,
    endDate: d(r.endAt),
    endTime: hm(r.endAt),
    endTz: r.endTz ?? r.startTz ?? tripTz,
    guests: r.details.guests ? String(r.details.guests) : "",
    seats: r.details.seats ?? "",
    cost: r.cost != null ? String(r.cost) : "",
    currency: r.currency ?? "",
    status: r.status,
    notes: r.notes,
    onItinerary,
  };
}

const TYPE_FOR_KIND: Partial<Record<Item["kind"], ReservationType>> = {
  lodging: "lodging",
  food: "restaurant",
  cafe: "restaurant",
  transit: "other",
};

/** A new booking: blank, or started from an itinerary item marked "to book" (its name, day and time). */
export function newDraft(b: TripBundle, from: Item | null, dayDate: string | null): Draft {
  const tz = b.trip.timezone;
  const type = from ? (TYPE_FOR_KIND[from.kind] ?? "activity") : "flight";
  const date = dayDate ?? "";
  return {
    type, title: from?.name ?? "", confirmationNo: "", providerName: "", flightNo: "",
    fromCode: "", fromName: "", toCode: "", toName: "", address: from?.address ?? "",
    startDate: date, startTime: from?.startTime ?? "", startTz: tz,
    endDate: type === "lodging" && date ? addDays(date, 1) : "", endTime: "", endTz: tz,
    guests: "", seats: "", cost: from?.cost != null ? String(from.cost) : "", currency: from?.costCurrency ?? "",
    status: "confirmed", notes: "",
    // the item already stands on the itinerary; don't add a second entry for it
    onItinerary: !from,
  };
}

export type DraftError = "errTitle" | "errTz" | "errOrder" | "errCost" | "errCurrency";

const wall = (date: string, time: string) => (date ? (time ? `${date}T${time}` : date) : null);

export function fromDraft(f: Draft, base: Pick<Reservation, "id" | "tripId" | "lat" | "lng">, fallbackCurrency: string):
  { ok: true; r: Reservation } | { ok: false; error: DraftError; tz?: string } {
  if (!f.title.trim()) return { ok: false, error: "errTitle" };
  for (const tz of [f.startTz, f.endTz]) if (tz.trim() && !isValidTz(tz.trim())) return { ok: false, error: "errTz", tz };
  const cost = f.cost.trim() ? parseAmount(f.cost) : null;
  if (Number.isNaN(cost)) return { ok: false, error: "errCost" };
  const currency = f.currency.trim().toUpperCase() || fallbackCurrency;
  if (cost != null && !isCurrency(currency)) return { ok: false, error: "errCurrency" };
  const transport = TRANSPORT.includes(f.type);
  const r: Reservation = {
    ...base,
    type: f.type,
    title: f.title.trim(),
    confirmationNo: f.confirmationNo.trim(),
    providerName: f.providerName.trim(),
    startAt: wall(f.startDate, f.startTime),
    startTz: f.startDate ? f.startTz.trim() || null : null,
    endAt: wall(f.endDate, f.endTime),
    endTz: f.endDate ? f.endTz.trim() || null : null,
    flightNo: f.type === "flight" && f.flightNo.trim() ? f.flightNo.replace(/\s+/g, "").toUpperCase() : null,
    cost,
    currency: cost != null ? currency : null,
    status: f.status,
    notes: f.notes,
    details: clean({
      fromCode: transport ? f.fromCode.trim().toUpperCase() : "",
      fromName: transport ? f.fromName.trim() : "",
      toCode: transport ? f.toCode.trim().toUpperCase() : "",
      toName: transport ? f.toName.trim() : "",
      address: transport ? "" : f.address.trim(),
      seats: f.seats.trim(),
      guests: f.guests.trim() ? Math.max(1, Math.round(Number(f.guests))) || undefined : undefined,
    }),
  };
  const a = instant(r, false);
  const b = instant(r, true);
  if (a != null && b != null && b < a) return { ok: false, error: "errOrder" };
  return { ok: true, r };
}

function clean<T extends Record<string, unknown>>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v != null)) as Partial<T>;
}
