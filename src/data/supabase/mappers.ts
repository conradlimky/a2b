/** Postgres rows (snake_case) ↔ domain objects (camelCase). */
import type { ItemPatch } from "@/domain/item-ops";
import type { TripChangeSet } from "@/domain/trip-ops";
import type {
  Checklist,
  Day,
  DayPlan,
  Expense,
  Item,
  List,
  Member,
  Reservation,
  ReservationDetails,
  Settlement,
  Trip,
  TripBundle,
} from "@/domain/types";
import type { Profile } from "../types";
import type { Database } from "./database.types";

type Tables = Database["public"]["Tables"];
export type Row<T extends keyof Tables> = Tables[T]["Row"];

const hm = (t: string | null) => (t ? t.slice(0, 5) : null);
const wall = (t: string | null) => (t ? t.slice(0, 16) : null);

export const toTrip = (r: Row<"trips">): Trip => ({
  id: r.id,
  title: r.title,
  description: r.description,
  coverPath: r.cover_path,
  destinationLabel: r.destination_label,
  center:
    r.center_lat != null && r.center_lng != null
      ? { lat: r.center_lat, lng: r.center_lng }
      : null,
  startDate: r.start_date,
  endDate: r.end_date,
  numDays: r.num_days,
  timezone: r.timezone,
  visibility: r.visibility,
  shareToken: r.share_token,
  currency: r.currency,
  homeCurrency: r.home_currency,
  homeRate: r.home_rate,
  homeRateDate: r.home_rate_date,
  budgetAmount: r.budget_amount,
  notes: r.notes,
  cityPack: r.city_pack,
});

export const toMember = (r: Row<"trip_members">): Member => ({
  id: r.id,
  tripId: r.trip_id,
  userId: r.user_id,
  displayName: r.display_name,
  inviteEmail: r.invite_email,
  inviteToken: r.invite_token,
  role: r.role,
  status: r.status,
});

export const toDay = (r: Row<"days">): Day => ({
  id: r.id,
  tripId: r.trip_id,
  dayIndex: r.day_index,
  date: r.date,
  title: r.title,
  colour: r.colour,
  notes: r.notes,
  notesYdoc: r.notes_ydoc,
  timezone: r.timezone,
  collapsed: r.collapsed,
  hiddenOnMap: r.hidden_on_map,
  sortKey: r.sort_key,
});

export const toPlan = (r: Row<"day_plans">): DayPlan => ({
  id: r.id,
  tripId: r.trip_id,
  dayId: r.day_id,
  label: r.label,
  title: r.title,
  isPrimary: r.is_primary,
  hiddenOnMap: r.hidden_on_map,
  sortKey: r.sort_key,
});

export const toList = (r: Row<"lists">): List => ({
  id: r.id,
  tripId: r.trip_id,
  title: r.title,
  colour: r.colour,
  icon: r.icon,
  collapsed: r.collapsed,
  sortKey: r.sort_key,
});

export const toItem = (r: Row<"items">): Item => ({
  id: r.id,
  tripId: r.trip_id,
  dayPlanId: r.day_plan_id,
  listId: r.list_id,
  type: r.type,
  kind: r.kind,
  placeId: r.place_id, placeRef: r.place_ref,
  name: r.name,
  lat: r.lat,
  lng: r.lng,
  address: r.address,
  approx: r.approx,
  sortKey: r.sort_key,
  startTime: hm(r.start_time),
  durationMinutes: r.duration_minutes,
  notes: r.notes,
  cost: r.cost,
  costCurrency: r.cost_currency,
  urls: r.urls,
  bookingStatus: r.booking_status,
  travelModeToNext: r.travel_mode_to_next,
  openingHoursText: r.opening_hours_text,
  closedWeekdays: r.closed_weekdays,
  locked: r.locked,
  visited: r.visited,
  reservationId: r.reservation_id,
  reservationRole: (r.reservation_role as Item["reservationRole"]) ?? null,
});

export const toReservation = (r: Row<"reservations">): Reservation => ({
  id: r.id,
  tripId: r.trip_id,
  type: r.type,
  title: r.title,
  confirmationNo: r.confirmation_no,
  providerName: r.provider_name,
  startAt: wall(r.start_at),
  startTz: r.start_tz,
  endAt: wall(r.end_at),
  endTz: r.end_tz,
  lat: r.lat,
  lng: r.lng,
  flightNo: r.flight_no,
  cost: r.cost,
  currency: r.currency,
  status: r.status,
  notes: r.notes,
  details: (r.details ?? {}) as ReservationDetails,
});

export const toExpense = (
  r: Row<"expenses">,
  shares: Row<"expense_shares">[],
): Expense => ({
  id: r.id,
  tripId: r.trip_id,
  description: r.description,
  amount: r.amount,
  currency: r.currency,
  fxRate: r.fx_rate,
  category: r.category,
  date: r.date,
  paidBy: r.paid_by,
  splitType: r.split_type,
  shares: shares
    .filter((s) => s.expense_id === r.id)
    .map((s) => ({ memberId: s.member_id, value: s.value })),
  itemId: r.item_id,
  reservationId: r.reservation_id,
});

export const toSettlement = (r: Row<"settlements">): Settlement => ({
  id: r.id,
  tripId: r.trip_id,
  fromMember: r.from_member,
  toMember: r.to_member,
  amount: r.amount,
  currency: r.currency,
  settledAt: r.settled_at,
});

export const toChecklist = (
  r: Row<"checklists">,
  items: Row<"checklist_items">[],
): Checklist => ({
  id: r.id,
  tripId: r.trip_id,
  dayId: r.day_id,
  title: r.title,
  kind: r.kind,
  sortKey: r.sort_key,
  items: items
    .filter((i) => i.checklist_id === r.id)
    .map((i) => ({
      id: i.id,
      text: i.text,
      done: i.done,
      assigneeId: i.assignee_id,
      sortKey: i.sort_key,
    })),
});

export const toProfile = (r: Row<"profiles">): Profile => ({
  id: r.id,
  name: r.name,
  homeCurrency: r.home_currency,
  units: r.units === "mi" ? "mi" : "km",
  timeFormat: r.time_format === "12" ? "12" : "24",
  defaultTravelMode: r.default_travel_mode,
});

/** create_trip payload */
export const newTripPayload = (b: TripBundle) => ({
  trip: {
    id: b.trip.id,
    title: b.trip.title,
    description: b.trip.description,
    destination_label: b.trip.destinationLabel,
    center_lat: b.trip.center?.lat ?? null,
    center_lng: b.trip.center?.lng ?? null,
    start_date: b.trip.startDate,
    end_date: b.trip.endDate,
    num_days: b.trip.numDays,
    timezone: b.trip.timezone,
    currency: b.trip.currency,
    home_currency: b.trip.homeCurrency,
    city_pack: b.trip.cityPack,
  },
  days: b.days.map((d) => ({
    id: d.id,
    day_index: d.dayIndex,
    date: d.date,
    sort_key: d.sortKey,
  })),
  plans: b.plans.map(planPayload),
  lists: b.lists.map((l) => ({
    id: l.id,
    title: l.title,
    colour: l.colour,
    sort_key: l.sortKey,
  })),
  invites: b.members
    .filter((m) => m.status === "pending")
    .map((m) => ({
      id: m.id,
      email: m.inviteEmail,
      display_name: m.displayName,
      role: m.role,
      invite_token: crypto.randomUUID(),
    })),
});

const planPayload = (p: DayPlan) => ({
  id: p.id,
  day_id: p.dayId,
  label: p.label,
  title: p.title,
  is_primary: p.isPrimary,
  sort_key: p.sortKey,
});

/** apply_trip_changes payload */
export const changePayload = (c: TripChangeSet) => ({
  trip_id: c.tripId,
  trip: {
    start_date: c.trip.startDate,
    end_date: c.trip.endDate,
    num_days: c.trip.numDays,
  },
  insert_days: c.insertDays.map((d) => ({
    id: d.id,
    day_index: d.dayIndex,
    date: d.date,
    sort_key: d.sortKey,
  })),
  insert_plans: c.insertPlans.map(planPayload),
  insert_lists: c.insertLists.map((l) => ({
    id: l.id,
    title: l.title,
    colour: l.colour,
    sort_key: l.sortKey,
  })),
  update_days: c.updateDays.map((d) => ({
    id: d.id,
    date: d.date,
    day_index: d.dayIndex,
  })),
  delete_day_ids: c.deleteDayIds,
  move_items: c.moveItems.map((m) => ({
    id: m.id,
    day_plan_id: m.dayPlanId,
    list_id: m.listId,
    sort_key: m.sortKey,
  })),
});

/** Item → insert row (snake_case). */
export const itemRow = (i: Item) => ({
  id: i.id, trip_id: i.tripId, day_plan_id: i.dayPlanId, list_id: i.listId, type: i.type, kind: i.kind, place_ref: i.placeRef,
  name: i.name, lat: i.lat, lng: i.lng, address: i.address, approx: i.approx, sort_key: i.sortKey, start_time: i.startTime,
  duration_minutes: i.durationMinutes, notes: i.notes, cost: i.cost, cost_currency: i.costCurrency, urls: i.urls,
  booking_status: i.bookingStatus, travel_mode_to_next: i.travelModeToNext, opening_hours_text: i.openingHoursText,
  closed_weekdays: i.closedWeekdays, locked: i.locked, visited: i.visited,
  reservation_id: i.reservationId, reservation_role: i.reservationRole,
});

const ITEM_COLUMNS: Record<string, string> = {
  dayPlanId: "day_plan_id", listId: "list_id", startTime: "start_time", durationMinutes: "duration_minutes",
  costCurrency: "cost_currency", bookingStatus: "booking_status", sortKey: "sort_key", travelModeToNext: "travel_mode_to_next",
};
/** ItemPatch → update row; unknown keys are dropped by the type. */
export const itemPatchRow = (p: ItemPatch) =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined).map(([k, v]) => [ITEM_COLUMNS[k] ?? k, v])) as Tables["items"]["Update"];

export const reservationRow = (r: Reservation) => ({
  id: r.id, trip_id: r.tripId, type: r.type, title: r.title, confirmation_no: r.confirmationNo,
  provider_name: r.providerName, start_at: r.startAt, start_tz: r.startTz, end_at: r.endAt, end_tz: r.endTz,
  lat: r.lat, lng: r.lng, flight_no: r.flightNo, cost: r.cost, currency: r.currency, status: r.status,
  notes: r.notes, details: r.details as Tables["reservations"]["Insert"]["details"],
});

export { toActivity, toAttachment, toComment } from "./mappers-collab";
