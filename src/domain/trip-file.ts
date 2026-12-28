/**
 * A trip as one file (D104): what the demo keeps in a browser, to move to another device or keep
 * safe. The file comes from outside, so everything in it is checked; unknown fields are dropped.
 */
import { z } from "zod";
import { isValidTz } from "@/lib/time";
import type { Journal } from "./journal";
import { cleanLink } from "./product-link";
import type { TripBundle } from "./types";

export const MAX_TRIP_FILE = 12 * 1024 * 1024;

const text = z.string().max(50_000);
const id = z.string().min(1).max(100);
const num = z.number();
const date = z.string().regex(/^\d{4}-\d\d-\d\d$/).refine((d) => !Number.isNaN(Date.parse(d)));
const stamp = z.string().refine((d) => !Number.isNaN(Date.parse(d)));
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:\d\d)?$/);
const tz = z.string().refine(isValidTz);
const currency = z.string().regex(/^[A-Z]{3}$/);
const lat = num.min(-90).max(90).nullable();
const lng = num.min(-180).max(180).nullable();
/** a link people can click: never anything but a web page */
const urls = z.array(text).transform((l) => l.filter((u) => /^https?:\/\//i.test(u)));

const bundle = z.object({
  trip: z.object({
    id, title: text.min(1), description: text, coverPath: text.nullable(), destinationLabel: text,
    center: z.object({ lat: num.min(-90).max(90), lng: num.min(-180).max(180) }).nullable(),
    startDate: date.nullable(), endDate: date.nullable(), numDays: num.int().min(1).max(400), timezone: tz,
    visibility: z.enum(["private", "link", "public_guide"]), shareToken: z.null(),
    currency, homeCurrency: currency.nullable(), homeRate: num.nullable(), homeRateDate: date.nullable(),
    budgetAmount: num.nullable(), cityPack: text.nullable(),
  }),
  members: z.array(z.object({
    id, tripId: id, userId: id.nullable(), displayName: text, inviteEmail: text.nullable(), inviteToken: z.null(),
    role: z.enum(["owner", "editor", "viewer"]), status: z.enum(["pending", "active"]),
  })).min(1),
  days: z.array(z.object({
    id, tripId: id, dayIndex: num.int(), date: date.nullable(), title: text, colour: z.string().regex(/^#[0-9a-f]{3,8}$/i).nullable(),
    timezone: tz.nullable(), collapsed: z.boolean(), hiddenOnMap: z.boolean(), sortKey: id,
  })).min(1),
  plans: z.array(z.object({ id, tripId: id, dayId: id, label: text, title: text, isPrimary: z.boolean(), hiddenOnMap: z.boolean(), sortKey: id })),
  items: z.array(z.object({
    id, tripId: id, dayPlanId: id, type: z.enum(["place", "note", "checklist", "reservation_ref"]),
    kind: z.enum(["food", "cafe", "sight", "outdoor", "activity", "event", "shop", "night", "lodging", "transit", "other"]),
    placeId: text.nullable(), placeRef: text.nullable(), name: text, lat, lng, address: text, approx: z.boolean(), sortKey: id,
    startTime: time.nullable(), durationMinutes: num.min(0).nullable(), notes: text, notesYdoc: z.null(),
    cost: num.nullable(), costCurrency: currency.nullable(), urls, bookingStatus: z.enum(["none", "todo", "booked"]),
    travelModeToNext: z.enum(["walk", "drive", "transit", "cycle", "flight", "none"]), openingHoursText: text,
    closedWeekdays: z.array(num.int().min(0).max(6)), locked: z.boolean(), visited: z.boolean(),
    reservationId: id.nullable(), reservationRole: z.enum(["start", "end"]).nullable(),
  })),
  reservations: z.array(z.object({
    id, tripId: id, type: z.enum(["flight", "lodging", "car_rental", "restaurant", "train", "bus", "ferry", "activity", "other"]),
    title: text, confirmationNo: text, providerName: text, startAt: stamp.nullable(), startTz: tz.nullable(), endAt: stamp.nullable(), endTz: tz.nullable(),
    lat, lng, flightNo: text.nullable(), cost: num.nullable(), currency: currency.nullable(), status: z.enum(["confirmed", "needs_review"]), notes: text,
    details: z.object({ fromCode: text, toCode: text, fromName: text, toName: text, address: text, guests: num, seats: text }).partial(),
  })),
  attachments: z.array(z.object({
    id, tripId: id, reservationId: id.nullable(), itemId: id.nullable(), name: text, path: text, mime: text, size: num, createdAt: stamp,
  })),
  comments: z.array(z.object({ id, tripId: id, itemId: id.nullable(), dayId: id.nullable(), authorId: id, body: text, mentions: z.array(id), createdAt: stamp })),
  expenses: z.array(z.object({
    id, tripId: id, description: text, amount: num, currency, fxRate: num.positive(), category: z.enum(["lodging", "food", "transport", "activities", "shopping", "other"]),
    date, paidBy: id, splitType: z.enum(["equal", "exact", "percent", "shares"]), shares: z.array(z.object({ memberId: id, value: num })),
    itemId: id.nullable(), reservationId: id.nullable(),
  })),
  settlements: z.array(z.object({ id, tripId: id, fromMember: id, toMember: id, amount: num, currency, settledAt: stamp })),
  checklists: z.array(z.object({
    id, tripId: id, dayId: id.nullable(), title: text, kind: z.enum(["packing", "todo", "shopping"]), sortKey: id, slotNames: z.record(z.string(), text).optional(),
    items: z.array(z.object({
      id, text, done: z.boolean(), assigneeId: id.nullable(), amount: num.nullable(), currency: currency.nullable(), sortKey: id,
      qty: num.int().positive().optional(), slot: text.nullish(), shop: text.nullish(),
      link: z.object({ url: z.string().max(2000), title: text.nullable(), image: z.string().max(200_000).nullable() }).nullish().transform((l) => (l === undefined ? undefined : cleanLink(l))),
    })),
  })),
}) satisfies z.ZodType<TripBundle>;

const journal = z.object({
  entries: z.array(z.object({ id, tripId: id, dayId: id, body: text, updatedAt: stamp })),
  photos: z.array(z.object({ id, tripId: id, dayId: id, itemId: id.nullable(), path: text, width: num, height: num, caption: text, createdAt: stamp })),
  shareToken: z.null(),
}) satisfies z.ZodType<Journal>;

const file = z.object({
  app: z.literal("a2b-trip"),
  version: z.literal(1),
  savedAt: stamp,
  /** who saved it: whoever opens it on another device takes their place */
  savedBy: id,
  bundle,
  journal,
  /** attachments and photos, by path */
  files: z.record(z.string(), z.string().regex(/^data:(image\/(jpeg|png|webp|gif|heic|heif)|application\/pdf|text\/plain)[;,]/)),
});
export type TripFile = z.infer<typeof file>;

/** The file's text. Links that open the trip to others stay behind. */
export function writeTripFile(b: TripBundle, j: Journal, files: Record<string, string>, savedBy: string, now: string): string {
  const paths = [...b.attachments, ...j.photos].map((x) => x.path);
  return JSON.stringify({
    app: "a2b-trip", version: 1, savedAt: now, savedBy,
    bundle: {
      ...b,
      trip: { ...b.trip, shareToken: null },
      members: b.members.map((m) => ({ ...m, inviteToken: null })),
      items: b.items.map((i) => ({ ...i, notesYdoc: null })),
    },
    journal: { ...j, shareToken: null },
    files: Object.fromEntries(paths.filter((p) => files[p]).map((p) => [p, files[p]])),
  });
}

/** The trip in a file for `userId`, or null when it isn't one of ours, is damaged or doesn't add up. */
export function readTripFile(raw: string, userId: string): TripFile | null {
  try {
    const first = file.parse(JSON.parse(raw));
    const mine = first.bundle.members.some((m) => m.userId === userId && m.status === "active");
    const f = mine ? first : file.parse(JSON.parse(raw.replaceAll(JSON.stringify(first.savedBy), JSON.stringify(userId))));
    return addsUp(f, userId) ? f : null;
  } catch {
    return null;
  }
}

/** Every part belongs to this trip and points at something that's there. */
function addsUp({ bundle: b, journal: j, files }: TripFile, userId: string): boolean {
  const ids = (l: { id: string }[]) => new Set(l.map((x) => x.id));
  const [days, plans, items, members] = [ids(b.days), ids(b.plans), ids(b.items), ids(b.members)];
  const rows = [b.members, b.days, b.plans, b.items, b.reservations, b.attachments, b.comments, b.expenses, b.settlements, b.checklists, j.entries, j.photos];
  return (
    rows.every((l) => ids(l).size === l.length && l.every((x) => x.tripId === b.trip.id)) &&
    b.members.some((m) => m.userId === userId && m.status === "active") &&
    b.members.filter((m) => m.role === "owner").length === 1 &&
    b.days.length === b.trip.numDays &&
    b.days.every((d) => b.plans.filter((p) => p.dayId === d.id && p.isPrimary).length === 1) &&
    b.plans.every((p) => days.has(p.dayId)) &&
    b.items.every((i) => plans.has(i.dayPlanId)) &&
    b.expenses.every((e) => members.has(e.paidBy) && e.shares.every((s) => members.has(s.memberId))) &&
    b.settlements.every((s) => members.has(s.fromMember) && members.has(s.toMember)) &&
    j.entries.every((e) => days.has(e.dayId)) &&
    j.photos.every((p) => days.has(p.dayId) && (!p.itemId || items.has(p.itemId))) &&
    [...b.attachments.map((a) => a.path), ...j.photos.map((p) => p.path), ...Object.keys(files)].every((p) => p.startsWith(`${b.trip.id}/`))
  );
}
