/**
 * Japan seed: "5 days in Japan: Tokyo → Kyoto → Osaka". Fictional group of three, used for
 * splitting, collaboration and multi-hotel / cross-time-zone cases. Coordinates are approximate.
 */
import { initialKeys } from "@/lib/order";
import { addDays } from "@/lib/time";
import type { Checklist, Day, DayPlan, Expense, Item, ItemKind, List, Member, Reservation, TripBundle } from "@/domain/types";
import { seedUuid } from "./ids";

export const JAPAN_TRIP_ID = seedUuid("japan:trip");
const id = (k: string) => seedUuid(`japan:${k}`);
const T = JAPAN_TRIP_ID;
const START = "2027-04-03";

/** [name, lat, lng, kind, start, minutes, notes?] */
type P = [string, number, number, ItemKind, string | null, number, string?];

const DAYS: { title: string; stops: P[] }[] = [
  { title: "Tokyo: arrive, Asakusa", stops: [
    ["Narita Airport Terminal 1", 35.7647, 140.3864, "transit", "07:15", 90, "Arrives 07:15 after the overnight flight."],
    ["Senso-ji", 35.7148, 139.7967, "sight", "11:00", 75],
    ["Nakamise-dori", 35.7116, 139.7963, "shop", "12:15", 45],
    ["Tokyo Skytree", 35.7101, 139.8107, "sight", "15:00", 90],
    ["Omoide Yokocho", 35.6931, 139.6995, "food", "19:00", 90] ] },
  { title: "Tokyo: Shibuya and Harajuku", stops: [
    ["Meiji Jingu", 35.6764, 139.6993, "sight", "09:30", 75],
    ["Takeshita-dori", 35.6717, 139.7031, "shop", "11:00", 60],
    ["Shibuya Crossing", 35.6595, 139.7005, "sight", "13:30", 30],
    ["Shibuya Sky", 35.6584, 139.7022, "sight", "17:30", 75, "Book the sunset slot."],
    ["Ichiran Shibuya", 35.6611, 139.7017, "food", "19:30", 60] ] },
  { title: "Kyoto: Fushimi Inari, Gion", stops: [
    ["Tokyo Station", 35.6812, 139.7671, "transit", "08:00", 20, "Shinkansen to Kyoto, about 2 h 15 min."],
    ["Fushimi Inari Taisha", 34.9671, 135.7727, "sight", "11:30", 150],
    ["Kiyomizu-dera", 34.9949, 135.785, "sight", "15:00", 90],
    ["Gion, Hanamikoji", 35.0037, 135.7751, "sight", "17:30", 60],
    ["Pontocho dinner", 35.0051, 135.7708, "food", "19:00", 90] ] },
  { title: "Kyoto: Arashiyama", stops: [
    ["Arashiyama Bamboo Grove", 35.017, 135.6713, "outdoor", "08:00", 60, "Go early to beat the crowds."],
    ["Tenryu-ji", 35.0156, 135.6738, "sight", "09:15", 60],
    ["Kinkaku-ji", 35.0394, 135.7292, "sight", "13:00", 60],
    ["Nishiki Market", 35.005, 135.7649, "food", "16:00", 75] ] },
  { title: "Osaka: castle, Dotonbori, fly home", stops: [
    ["Osaka Castle", 34.6873, 135.5262, "sight", "10:00", 120],
    ["Kuromon Market", 34.6654, 135.5065, "food", "12:30", 60],
    ["Dotonbori", 34.6687, 135.5013, "night", "18:00", 120] ] },
];

const MAYBE: P[] = [
  ["teamLab Planets", 35.6491, 139.7898, "activity", null, 120],
  ["Tsukiji Outer Market", 35.6654, 139.7707, "food", null, 90],
  ["Nara Park", 34.685, 135.843, "outdoor", null, 180],
  ["Umeda Sky Building", 34.7053, 135.4906, "sight", null, 60],
  ["Philosopher's Path", 35.0269, 135.7948, "outdoor", null, 60],
  ["Golden Gai", 35.6938, 139.7045, "night", null, 90],
  ["Akihabara", 35.6984, 139.7731, "shop", null, 120],
  ["Shinjuku Gyoen", 35.6852, 139.71, "outdoor", null, 90],
];

const RESTAURANTS: P[] = [
  ["Sushi Dai", 35.6655, 139.7707, "food", null, 60],
  ["Afuri Harajuku", 35.6707, 139.7053, "food", null, 45],
  ["Okonomiyaki Kiji", 34.7055, 135.4983, "food", null, 60],
  ["Gyukatsu Motomura", 35.6594, 139.6985, "food", null, 45],
];

const HOTELS = [
  { k: "h1", title: "Hotel Gracery Shinjuku", lat: 35.6948, lng: 139.7016, in: "2027-04-03T15:00", out: "2027-04-05T11:00" },
  { k: "h2", title: "Kyoto Machiya Inn, Gion", lat: 35.0029, lng: 135.7767, in: "2027-04-05T15:00", out: "2027-04-07T10:00" },
  { k: "h3", title: "Cross Hotel Osaka", lat: 34.6697, lng: 135.5016, in: "2027-04-07T14:00", out: "2027-04-08T09:00" },
];

function place(p: P, key: string, sortKey: string, owner: { dayPlanId?: string; listId?: string }): Item {
  const [name, lat, lng, kind, start, minutes, notes] = p;
  return {
    id: id(key), tripId: T, dayPlanId: owner.dayPlanId ?? null, listId: owner.listId ?? null,
    type: "place", kind, placeId: null, placeRef: null, name, lat, lng, address: "", approx: false, sortKey,
    startTime: start, durationMinutes: minutes, notes: notes ?? "", cost: null, costCurrency: null, urls: [],
    bookingStatus: "none", travelModeToNext: "transit", openingHoursText: "", closedWeekdays: [], locked: false, visited: false, reservationId: null, reservationRole: null,
  };
}

export function buildJapanSeed(): TripBundle {
  const people = ["Maya", "Ken", "Priya"];
  const members: Member[] = people.map((n, k) => ({
    id: id(`m${k}`), tripId: T, userId: null, displayName: n, inviteEmail: null,
    role: k === 0 ? "owner" : k === 1 ? "editor" : "viewer", status: "active",
  }));
  const dayKeys = initialKeys(DAYS.length);
  const days: Day[] = [];
  const plans: DayPlan[] = [];
  const items: Item[] = [];
  DAYS.forEach((d, i) => {
    const dayId = id(`d${i}`);
    const planId = id(`d${i}:A`);
    days.push({ id: dayId, tripId: T, dayIndex: i, date: addDays(START, i), title: d.title, colour: null, notes: "", notesYdoc: null, timezone: null, collapsed: false, hiddenOnMap: false, sortKey: dayKeys[i] });
    plans.push({ id: planId, tripId: T, dayId, label: "A", title: "", isPrimary: true, hiddenOnMap: false, sortKey: "a0" });
    const keys = initialKeys(d.stops.length);
    d.stops.forEach((p, k) => items.push(place(p, `d${i}s${k}`, keys[k], { dayPlanId: planId })));
  });
  const lists: List[] = [
    { id: id("l0"), tripId: T, title: "Maybe", colour: null, icon: null, collapsed: false, sortKey: "a0" },
    { id: id("l1"), tripId: T, title: "Restaurants", colour: "#EE7733", icon: "utensils", collapsed: false, sortKey: "a1" },
  ];
  [MAYBE, RESTAURANTS].forEach((ps, li) => {
    const keys = initialKeys(ps.length);
    ps.forEach((p, k) => items.push(place(p, `l${li}p${k}`, keys[k], { listId: lists[li].id })));
  });
  const reservations: Reservation[] = [
    { id: id("f1"), tripId: T, type: "flight", title: "SQ 638 Singapore → Tokyo Narita", confirmationNo: "K7Q2ZP", providerName: "Singapore Airlines",
      startAt: "2027-04-02T23:40", startTz: "Asia/Singapore", endAt: "2027-04-03T07:15", endTz: "Asia/Tokyo", lat: 35.7647, lng: 140.3864,
      flightNo: "SQ638", cost: 1240, currency: "SGD", status: "confirmed", notes: "",
      details: { fromCode: "SIN", fromName: "Singapore Changi", toCode: "NRT", toName: "Tokyo Narita" } },
    { id: id("f2"), tripId: T, type: "flight", title: "SQ 619 Osaka Kansai → Singapore", confirmationNo: "K7Q2ZP", providerName: "Singapore Airlines",
      startAt: "2027-04-07T23:55", startTz: "Asia/Tokyo", endAt: "2027-04-08T05:50", endTz: "Asia/Singapore", lat: 34.4347, lng: 135.244,
      flightNo: "SQ619", cost: null, currency: null, status: "confirmed", notes: "",
      details: { fromCode: "KIX", fromName: "Osaka Kansai", toCode: "SIN", toName: "Singapore Changi" } },
    ...HOTELS.map((h, k): Reservation => ({
      id: id(h.k), tripId: T, type: "lodging", title: h.title, confirmationNo: `HX${4410 + k}`, providerName: "",
      startAt: h.in, startTz: "Asia/Tokyo", endAt: h.out, endTz: "Asia/Tokyo", lat: h.lat, lng: h.lng,
      flightNo: null, cost: [64000, 58000, 21000][k], currency: "JPY", status: "confirmed", notes: "", details: { guests: 3 } })),
    { id: id("r1"), tripId: T, type: "train", title: "Shinkansen Nozomi, Tokyo → Kyoto", confirmationNo: "", providerName: "JR Central",
      startAt: "2027-04-05T08:30", startTz: "Asia/Tokyo", endAt: "2027-04-05T10:45", endTz: "Asia/Tokyo", lat: null, lng: null,
      flightNo: null, cost: 41790, currency: "JPY", status: "confirmed", notes: "3 reserved seats",
      details: { fromName: "Tokyo", toName: "Kyoto", seats: "Car 7, 12A–C" } },
  ];
  const [maya, ken, priya] = members.map((m) => m.id);
  const equal = members.map((m) => ({ memberId: m.id, value: 1 }));
  const e = (k: string, description: string, amount: number, currency: string, fxRate: number, category: Expense["category"], date: string, paidBy: string,
    splitType: Expense["splitType"] = "equal", shares = equal): Expense =>
    ({ id: id(k), tripId: T, description, amount, currency, fxRate, category, date, paidBy, splitType, shares, itemId: null, reservationId: null });
  // paid bookings point at their booking, so its cost isn't also counted as planned
  const paidFor = (e: Expense, k: string): Expense => ({ ...e, reservationId: id(k) });
  const expenses: Expense[] = [
    paidFor(e("e1", "Flights, 3 people", 3720, "SGD", 112.4, "transport", "2027-01-15", maya), "f1"),
    paidFor(e("e2", "Hotel Gracery, 2 nights", 64000, "JPY", 1, "lodging", "2027-04-03", ken), "h1"),
    paidFor(e("e3", "Kyoto machiya, 2 nights", 58000, "JPY", 1, "lodging", "2027-04-05", priya), "h2"),
    paidFor(e("e4", "Cross Hotel Osaka", 21000, "JPY", 1, "lodging", "2027-04-07", maya), "h3"),
    paidFor(e("e5", "Shinkansen × 3", 41790, "JPY", 1, "transport", "2027-04-05", ken), "r1"),
    e("e6", "Omoide Yokocho dinner", 9600, "JPY", 1, "food", "2027-04-03", priya, "exact",
      [{ memberId: maya, value: 3800 }, { memberId: ken, value: 3200 }, { memberId: priya, value: 2600 }]),
    e("e7", "Shibuya Sky tickets", 7800, "JPY", 1, "activities", "2027-04-04", maya, "shares",
      [{ memberId: maya, value: 2 }, { memberId: ken, value: 1 }, { memberId: priya, value: 0 }]),
    e("e8", "Nishiki Market snacks", 4500, "JPY", 1, "food", "2027-04-06", ken, "percent",
      [{ memberId: maya, value: 50 }, { memberId: ken, value: 25 }, { memberId: priya, value: 25 }]),
  ];
  const packing = ["Passports", "JR tickets (printed)", "Power adapter (Type A)", "Coin purse", "Comfortable walking shoes"];
  const pk = initialKeys(packing.length);
  const checklists: Checklist[] = [{
    id: id("c1"), tripId: T, dayId: null, title: "Packing", kind: "packing", sortKey: "a0",
    items: packing.map((text, k) => ({ id: id(`c1i${k}`), text, done: k === 0, assigneeId: k === 1 ? ken : null, amount: null, currency: null, sortKey: pk[k] })),
  }];
  return {
    trip: {
      id: T, title: "5 days in Japan: Tokyo → Kyoto → Osaka", description: "", coverPath: null, destinationLabel: "Tokyo, Kyoto, Osaka",
      center: { lat: 35.0, lng: 137.5 }, startDate: START, endDate: addDays(START, 4), numDays: 5, timezone: "Asia/Tokyo",
      visibility: "private", shareToken: null, currency: "JPY", homeCurrency: "SGD", homeRate: 0.0089, homeRateDate: "2027-01-15", budgetAmount: 600000,
      notes: "", cityPack: null,
    },
    members, days, plans, lists, items, reservations, attachments: [], comments: [], expenses, settlements: [], checklists,
  };
}
