/** Domain model, camelCase mirror of the Postgres schema (supabase/migrations). IDs are UUIDs. */
import type { ProductLink } from "./product-link";
import type { SortKey } from "@/lib/order";

export type Role = "owner" | "editor" | "viewer";
export type TravelMode = "walk" | "drive" | "transit" | "cycle" | "flight" | "none";
export type ItemType = "place" | "note" | "checklist" | "reservation_ref";
export type ItemKind =
  | "food"
  | "cafe"
  | "sight"
  | "outdoor"
  | "activity"
  | "event"
  | "shop"
  | "night"
  | "lodging"
  | "transit"
  | "other";
export type BookingStatus = "none" | "todo" | "booked";
export type ReservationType =
  | "flight"
  | "lodging"
  | "car_rental"
  | "restaurant"
  | "train"
  | "bus"
  | "ferry"
  | "activity"
  | "other";
export type ExpenseCategory = "lodging" | "food" | "transport" | "activities" | "shopping" | "other";
export type SplitType = "equal" | "exact" | "percent" | "shares";
export type Visibility = "private" | "link" | "public_guide";

export interface Member {
  id: string;
  tripId: string;
  userId: string | null;
  displayName: string;
  inviteEmail: string | null;
  /** pending invites only: the secret in the invite link */
  inviteToken?: string | null;
  role: Role;
  status: "pending" | "active";
}

export interface Trip {
  id: string;
  title: string;
  description: string;
  coverPath: string | null;
  destinationLabel: string;
  center: { lat: number; lng: number } | null;
  startDate: string | null;
  endDate: string | null;
  numDays: number;
  timezone: string;
  visibility: Visibility;
  /** set while "anyone with the link can view" is on (owner only changes it) */
  shareToken: string | null;
  currency: string;
  homeCurrency: string | null;
  /** trip currency → home currency, as stored with its date */
  homeRate: number | null;
  homeRateDate: string | null;
  budgetAmount: number | null;
  /** city pack id, e.g. "seoul" */
  cityPack: string | null;
}

export interface Day {
  id: string;
  tripId: string;
  dayIndex: number;
  date: string | null;
  title: string;
  colour: string | null;
  timezone: string | null;
  collapsed: boolean;
  hiddenOnMap: boolean;
  sortKey: SortKey;
}

export interface DayPlan {
  id: string;
  tripId: string;
  dayId: string;
  /** "A", "B", … */
  label: string;
  title: string;
  isPrimary: boolean;
  hiddenOnMap: boolean;
  sortKey: SortKey;
}

export interface Item {
  id: string;
  tripId: string;
  /** every item is on a day plan (D60: no lists) */
  dayPlanId: string;
  type: ItemType;
  kind: ItemKind;
  placeId: string | null;
  /** provider place reference, "<provider>:<id>", for refetching details */
  placeRef: string | null;
  name: string;
  lat: number | null;
  lng: number | null;
  address: string;
  /** pin is neighbourhood-level */
  approx: boolean;
  sortKey: SortKey;
  startTime: string | null;
  durationMinutes: number | null;
  notes: string;
  /** base64 Yjs state of the shared stop notes (D61; the plain `notes` is kept in step) */
  notesYdoc: string | null;
  cost: number | null;
  costCurrency: string | null;
  urls: string[];
  bookingStatus: BookingStatus;
  travelModeToNext: TravelMode;
  /** free-text opening hours from the prototype, e.g. "08:00–22:00"; structured hours come from places */
  openingHoursText: string;
  closedWeekdays: number[];
  locked: boolean;
  visited: boolean;
  /** set on items made from a booking: "start" = check-in / departure, "end" = check-out / arrival */
  reservationId: string | null;
  reservationRole: "start" | "end" | null;
}

/** Type-specific booking fields (stored as `reservations.details` jsonb). */
export interface ReservationDetails {
  /** airport or station code, e.g. "SIN" */
  fromCode?: string;
  toCode?: string;
  fromName?: string;
  toName?: string;
  address?: string;
  guests?: number;
  seats?: string;
}

export interface Reservation {
  id: string;
  tripId: string;
  type: ReservationType;
  title: string;
  confirmationNo: string;
  providerName: string;
  startAt: string | null;
  startTz: string | null;
  endAt: string | null;
  endTz: string | null;
  lat: number | null;
  lng: number | null;
  flightNo: string | null;
  cost: number | null;
  currency: string | null;
  status: "confirmed" | "needs_review";
  notes: string;
  details: ReservationDetails;
}

/** A file kept with a booking or a stop (private Storage; opened through short-lived signed URLs). */
export interface Attachment {
  id: string;
  tripId: string;
  reservationId: string | null;
  itemId: string | null;
  name: string;
  /** "<trip id>/<uuid>-<file name>" in the attachments bucket */
  path: string;
  mime: string;
  size: number;
  createdAt: string;
}

export interface ExpenseShare {
  memberId: string;
  value: number;
}

export interface Expense {
  id: string;
  tripId: string;
  description: string;
  amount: number;
  currency: string;
  fxRate: number;
  category: ExpenseCategory;
  date: string;
  paidBy: string;
  splitType: SplitType;
  /** equal: value > 0 marks who shares; exact: amounts in `currency`; percent: 0–100; shares: weights */
  shares: ExpenseShare[];
  /** the stop or booking this was paid for, if any (so its planned cost isn't counted twice) */
  itemId: string | null;
  reservationId: string | null;
}

/** A repayment between two people, in the trip currency. */
export interface Settlement {
  id: string;
  tripId: string;
  fromMember: string;
  toMember: string;
  amount: number;
  currency: string;
  settledAt: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  assigneeId: string | null;
  /** optional price, e.g. what it costs to buy or book */
  amount: number | null;
  currency: string | null;
  sortKey: SortKey;
  /** how many (none = 1) */
  qty?: number;
  /** the suitcase compartment it's packed in (M24), or goes back to while it's out */
  slot?: string | null;
  /** the shop it's to be bought from (M25) */
  shop?: string | null;
  /** its product page (D116) */
  link?: ProductLink | null;
}

export interface Checklist {
  id: string;
  tripId: string;
  dayId: string | null;
  title: string;
  kind: "packing" | "todo" | "shopping";
  sortKey: SortKey;
  /** names people gave the compartments, by slot */
  slotNames?: Record<string, string>;
  items: ChecklistItem[];
}

/** Everything the planner needs for one trip, as loaded by a TripRepository. */
export interface TripBundle {
  trip: Trip;
  members: Member[];
  days: Day[];
  plans: DayPlan[];
  items: Item[];
  reservations: Reservation[];
  attachments: Attachment[];
  comments: Comment[];
  expenses: Expense[];
  settlements: Settlement[];
  checklists: Checklist[];
}

export interface TripSummary {
  id: string;
  title: string;
  destinationLabel: string;
  startDate: string | null;
  endDate: string | null;
  numDays: number;
  stopCount: number;
  memberCount: number;
  /** the signed-in user's role on this trip */
  myRole: Role;
}

/** A comment on a stop or a day; `mentions` are member ids. Any member, viewers included, may comment. */
export interface Comment {
  id: string;
  tripId: string;
  itemId: string | null;
  dayId: string | null;
  authorId: string;
  body: string;
  mentions: string[];
  createdAt: string;
}

/** One line of the trip's activity feed (database triggers; the fixture diffs bundles). */
export interface ActivityEntry {
  id: string;
  tripId: string;
  actorId: string | null;
  verb: "insert" | "update" | "delete" | "move";
  entity: string;
  entityId: string | null;
  label: string;
  fields: string[];
  createdAt: string;
}
