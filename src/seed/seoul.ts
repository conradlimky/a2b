/**
 * The Seoul trip. `data/seoul-trip.json` is a made-up one for the tests; `next.config.ts` swaps in
 * the owner's own (git-ignored) on their computer, and `data/no-trip.json` in every public build.
 */
import type { ProductLink } from "@/domain/product-link";
import { parsePriced } from "@/domain/checklist-ops";
import raw from "@/seed/data/seoul-trip.json";
import { initialKeys } from "@/lib/order";
import { addDays } from "@/lib/time";
import type {
  BookingStatus,
  Checklist,
  Day,
  DayPlan,
  Expense,
  ExpenseCategory,
  Item,
  ItemKind,
  Member,
  Reservation,
  TravelMode,
  TripBundle,
} from "@/domain/types";
import { seedUuid } from "./ids";

interface RawItem {
  id: string;
  type: string;
  name: string;
  lat: number | null;
  lng: number | null;
  address?: string;
  startTime?: string;
  durationMinutes?: number;
  notes?: string;
  cost?: number;
  link?: string;
  openingHours?: string;
  closedDays?: number[];
  travelModeToNext?: string;
  locked?: boolean;
  booking?: string;
  kind?: string;
}
interface RawPlan {
  id: string;
  label: string;
  title?: string;
  hidden?: boolean;
  items: RawItem[];
}
interface RawDay {
  id: string;
  autoIdx: number;
  colour: string | null;
  title: string;
  planATitle?: string;
  notes: string;
  hiddenOnMap: boolean;
  collapsed: boolean;
  items: RawItem[];
  plans?: RawPlan[];
}

const S = raw.sample as unknown as {
  title: string;
  destination: string;
  center: { lat: number; lng: number };
  timezone: string;
  startDate: string;
  endDate: string;
  numDays: number;
  currency: string;
  homeCurrency: string;
  rate: number;
  rateDate: string;
  budget: number;
  travellers: { id: string; name: string }[];
  days: RawDay[];
  reservations: {
    id: string;
    type: string;
    title: string;
    confirmation: string;
    start: string;
    startTz?: string;
    end: string;
    endTz?: string;
    lat: number | null;
    lng: number | null;
    cost: number;
    notes: string;
  }[];
  expenses: { id: string; description: string; amount: number; category: string; date: string; paidBy: string }[];
  /** `since` = the version that added it (1 when left out) */
  checklists: { id: string; title: string; since?: number; slotNames?: Record<string, string>; items: { id: string; text: string; done: boolean; since?: number; qty?: number; slot?: string; shop?: string; link?: ProductLink }[] }[];
};

/** false in public builds, which carry no Seoul trip */
export const HAS_SEOUL = !!S;
/** raised when the owner's lists gain things, so browsers that saved the trip earlier get them too */
export const SEOUL_VERSION: number = raw.version;
export const SEOUL_TRIP_ID = seedUuid("seoul:trip");
const id = (k: string) => seedUuid(`seoul:${k}`);
const SINCE = new Map((S?.checklists ?? []).flatMap((c) => [c, ...c.items]).map((x) => [id(x.id), x.since ?? 1]));
/** the version that added a list or a thing on one */
export const seoulSince = (key: string): number => SINCE.get(key) ?? 1;
const MODES: TravelMode[] = ["walk", "drive", "transit", "cycle", "flight", "none"];
const KINDS: ItemKind[] = ["food", "cafe", "sight", "outdoor", "activity", "event", "shop", "night", "lodging", "transit", "other"];

function toItem(r: RawItem, sortKey: string, dayPlanId: string): Item {
  return {
    id: id(r.id),
    tripId: SEOUL_TRIP_ID,
    dayPlanId,
    type: r.type === "note" ? "note" : "place",
    kind: KINDS.includes(r.kind as ItemKind) ? (r.kind as ItemKind) : "other",
    placeId: null,
    placeRef: null,
    name: r.name,
    lat: r.lat,
    lng: r.lng,
    address: r.address ?? "",
    approx: false,
    sortKey,
    startTime: r.startTime || null,
    durationMinutes: r.durationMinutes || null,
    notes: r.notes ?? "",
    notesYdoc: null,
    cost: r.cost || null,
    costCurrency: r.cost ? S.currency : null,
    urls: r.link ? [r.link] : [],
    bookingStatus: (["none", "todo", "booked"].includes(r.booking ?? "") ? r.booking : "none") as BookingStatus,
    travelModeToNext: MODES.includes(r.travelModeToNext as TravelMode) ? (r.travelModeToNext as TravelMode) : "transit",
    openingHoursText: r.openingHours ?? "",
    closedWeekdays: r.closedDays ?? [],
    locked: !!r.locked,
    visited: false,
    reservationId: null,
    reservationRole: null,
  };
}

const items = (rs: RawItem[], dayPlanId: string) => {
  const keys = initialKeys(rs.length);
  return rs.map((r, k) => toItem(r, keys[k], dayPlanId));
};

function buildDays(): { days: Day[]; plans: DayPlan[]; items: Item[] } {
  const dayKeys = initialKeys(S.days.length);
  const days: Day[] = [];
  const plans: DayPlan[] = [];
  const out: Item[] = [];
  S.days.forEach((d, i) => {
    const dayId = id(d.id);
    days.push({
      id: dayId,
      tripId: SEOUL_TRIP_ID,
      dayIndex: i,
      date: addDays(S.startDate, i),
      title: d.title,
      colour: d.colour,
      timezone: null,
      collapsed: d.collapsed,
      hiddenOnMap: d.hiddenOnMap,
      sortKey: dayKeys[i],
    });
    const extra = d.plans ?? [];
    const planKeys = initialKeys(1 + extra.length);
    const primary = id(`${d.id}:planA`);
    plans.push({ id: primary, tripId: SEOUL_TRIP_ID, dayId, label: "A", title: d.planATitle ?? "", isPrimary: true, hiddenOnMap: false, sortKey: planKeys[0] });
    out.push(...items(d.items, primary));
    extra.forEach((p, k) => {
      const pid = id(p.id);
      plans.push({ id: pid, tripId: SEOUL_TRIP_ID, dayId, label: p.label, title: p.title ?? "", isPrimary: false, hiddenOnMap: !!p.hidden, sortKey: planKeys[k + 1] });
      out.push(...items(p.items, pid));
    });
  });
  return { days, plans, items: out };
}

const CATEGORY: Record<string, ExpenseCategory> = {
  Lodging: "lodging",
  Food: "food",
  Transport: "transport",
  Activities: "activities",
  Shopping: "shopping",
  Other: "other",
};

export function buildSeoulSeed(): TripBundle {
  const { days, plans, items: dayItems } = buildDays();
  const members: Member[] = S.travellers.map((t, k) => ({
    id: id(t.id),
    tripId: SEOUL_TRIP_ID,
    userId: null,
    displayName: t.name,
    inviteEmail: null,
    role: k === 0 ? "owner" : "editor",
    status: "active",
  }));
  // the prototype keeps the first flight's landing time as its start; it is an arrival (departure unknown)
  const arrivalOnly = (r: (typeof S.reservations)[number]) => r.type === "flight" && /\blands\b/i.test(r.title);
  const reservations: Reservation[] = S.reservations.map((r) => arrivalOnly(r) ? { ...r, end: r.start, endTz: r.startTz ?? "", start: "", startTz: undefined } : r).map((r) => ({
    id: id(r.id),
    tripId: SEOUL_TRIP_ID,
    type: r.type === "car" ? "car_rental" : (r.type as Reservation["type"]),
    title: r.title,
    confirmationNo: r.confirmation,
    providerName: "",
    startAt: r.start || null,
    startTz: r.start ? (r.startTz ?? S.timezone) : null,
    endAt: r.end || null,
    endTz: r.end ? (r.endTz || S.timezone) : null,
    lat: r.lat,
    lng: r.lng,
    flightNo: /^[A-Z0-9]{2}-?\d{2,4}/.exec(r.title)?.[0].replace("-", "") ?? null,
    cost: r.cost || null,
    currency: r.cost ? S.currency : null,
    status: "confirmed",
    notes: r.notes,
    details: r.type !== "flight" ? {} : r.start ? { fromCode: "ICN", fromName: "Incheon" } : { toCode: "ICN", toName: "Incheon" },
  }));
  const expenses: Expense[] = S.expenses.map((e) => ({
    id: id(e.id),
    tripId: SEOUL_TRIP_ID,
    description: e.description,
    amount: e.amount,
    currency: S.currency,
    fxRate: 1,
    category: CATEGORY[e.category] ?? "other",
    date: e.date,
    paidBy: id(e.paidBy),
    splitType: "equal",
    shares: members.map((m) => ({ memberId: m.id, value: 1 })),
    itemId: null,
    reservationId: null,
  }));
  const priced = (text: string) => parsePriced(text, S.currency);
  const ckKeys = initialKeys(S.checklists.length);
  const checklists: Checklist[] = S.checklists.map((c, k) => {
    const keys = initialKeys(c.items.length);
    return {
      id: id(c.id),
      tripId: SEOUL_TRIP_ID,
      dayId: null,
      title: c.title,
      kind: /buy|pack/i.test(c.title) ? "packing" : "todo",
      sortKey: ckKeys[k],
      ...(c.slotNames && { slotNames: c.slotNames }),
      items: c.items.map(({ id: key, text, done, qty, slot, shop, link }, j) => ({ ...(qty && { qty }), ...(slot && { slot }), ...(shop && { shop }), ...(link && { link }), id: id(key), ...priced(text), done, assigneeId: null, sortKey: keys[j] })),
    };
  });
  return {
    trip: {
      id: SEOUL_TRIP_ID,
      title: S.title,
      description: "",
      coverPath: null,
      destinationLabel: S.destination,
      center: S.center,
      startDate: S.startDate,
      endDate: S.endDate,
      numDays: S.numDays,
      timezone: S.timezone,
      visibility: "private",
      shareToken: null,
      currency: S.currency,
      homeCurrency: S.homeCurrency,
      homeRate: S.rate,
      homeRateDate: S.rateDate,
      budgetAmount: S.budget,
      cityPack: "seoul",
    },
    members,
    days,
    plans,
    items: dayItems,
    reservations,
    attachments: [],
    comments: [],
    expenses,
    settlements: [],
    checklists,
  };
}
