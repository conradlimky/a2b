/**
 * Budget maths, pure and shared by both backends and the UI. Money is handled in the trip
 * currency's minor units (yen, won, cents) as integers, so splits always add up exactly.
 * Each expense carries the rate it was entered at (1 unit of its currency in trip currency);
 * nothing here looks rates up, so changing rates later never changes history.
 */
import type { Expense, ExpenseCategory, Item, ItemKind, Reservation, ReservationType, TripBundle } from "./types";

export const CATEGORIES: ExpenseCategory[] = ["lodging", "food", "transport", "activities", "shopping", "other"];

/** Digits after the point for a currency (JPY/KRW 0, SGD 2). */
export function decimals(currency: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}
/** An amount as people type it ("1,234.50", "1 234"), or NaN. */
export function parseAmount(typed: string): number {
  const s = typed.trim();
  return /^(\d+|\d{1,3}([, ]\d{3})+)?(\.\d*)?$/.test(s) && /\d/.test(s) ? Number(s.replace(/[, ]/g, "")) : NaN;
}
/** A currency code as money is saved with: three capital letters. */
export const isCurrency = (code: string) => /^[A-Z]{3}$/.test(code);
export const toMinor = (amount: number, currency: string) => Math.round(amount * 10 ** decimals(currency));
export const fromMinor = (minor: number, currency: string) => minor / 10 ** decimals(currency);

/** An expense in trip-currency minor units, at its stored rate. */
export const expenseMinor = (e: Expense, tripCurrency: string) => toMinor(e.amount * e.fxRate, tripCurrency);

/**
 * Split `total` (integer) by weights so the parts are integers that add up to `total` exactly:
 * floor each part, then hand the leftover units to the largest remainders (earlier entries win ties).
 */
export function splitMinor(total: number, weights: { id: string; w: number }[]): Map<string, number> {
  const out = new Map<string, number>();
  const sum = weights.reduce((s, x) => s + Math.max(0, x.w), 0);
  if (sum <= 0 || weights.length === 0) return out;
  const raw = weights.map((x, i) => ({ id: x.id, i, exact: (total * Math.max(0, x.w)) / sum }));
  let left = total;
  for (const r of raw) {
    const f = Math.floor(r.exact);
    out.set(r.id, f);
    left -= f;
  }
  [...raw].sort((a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact)) || a.i - b.i)
    .slice(0, left)
    .forEach((r) => out.set(r.id, out.get(r.id)! + 1));
  return out;
}

/** Why a split can't be saved, or null. `amount` is in the expense's own currency. */
export function splitProblem(e: Pick<Expense, "amount" | "currency" | "splitType" | "shares">):
  | { kind: "nobody" }
  | { kind: "exact"; diff: number }
  | { kind: "percent"; diff: number }
  | null {
  const used = e.shares.filter((s) => s.value > 0);
  if (used.length === 0) return { kind: "nobody" };
  if (e.splitType === "exact") {
    const diff = fromMinor(toMinor(e.amount, e.currency) - used.reduce((s, x) => s + toMinor(x.value, e.currency), 0), e.currency);
    return diff === 0 ? null : { kind: "exact", diff };
  }
  if (e.splitType === "percent") {
    const diff = Math.round((100 - used.reduce((s, x) => s + x.value, 0)) * 1000) / 1000;
    return diff === 0 ? null : { kind: "percent", diff };
  }
  return null;
}

/** What each person owes for one expense, in trip-currency minor units. */
export function owed(e: Expense, tripCurrency: string): Map<string, number> {
  const weights = e.shares.map((s) => ({ id: s.memberId, w: e.splitType === "equal" ? (s.value > 0 ? 1 : 0) : s.value }));
  return splitMinor(expenseMinor(e, tripCurrency), weights);
}

export interface Transfer {
  from: string;
  to: string;
  /** trip-currency minor units */
  amount: number;
}

/** Per member: paid minus owed, plus settlements (positive: others owe them). */
export function balances(b: Pick<TripBundle, "trip" | "members" | "expenses" | "settlements">): Map<string, number> {
  const cur = b.trip.currency;
  const bal = new Map<string, number>(b.members.filter((m) => m.status === "active").map((m) => [m.id, 0]));
  const add = (id: string, v: number) => bal.set(id, (bal.get(id) ?? 0) + v);
  for (const e of b.expenses) {
    add(e.paidBy, expenseMinor(e, cur));
    for (const [id, v] of owed(e, cur)) add(id, -v);
  }
  for (const s of b.settlements) {
    const v = toMinor(s.amount, cur);
    add(s.fromMember, v);
    add(s.toMember, -v);
  }
  return bal;
}

/**
 * Who pays whom: repeatedly the person owed most is paid by the person owing most. At most n−1
 * transfers, usually fewer; amounts are exact.
 */
export function settleUp(bal: Map<string, number>): Transfer[] {
  const cred = [...bal].filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const debt = [...bal].filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const out: Transfer[] = [];
  const order = (xs: { id: string; v: number }[]) => xs.sort((a, b) => b.v - a.v || a.id.localeCompare(b.id));
  while (order(cred).length && order(debt).length && cred[0].v > 0 && debt[0].v > 0) {
    const amount = Math.min(cred[0].v, debt[0].v);
    out.push({ from: debt[0].id, to: cred[0].id, amount });
    cred[0].v -= amount;
    debt[0].v -= amount;
    if (cred[0].v === 0) cred.shift();
    if (debt[0].v === 0) debt.shift();
  }
  return out;
}

const KIND_CAT: Record<ItemKind, ExpenseCategory> = {
  food: "food", cafe: "food", night: "food", sight: "activities", outdoor: "activities", activity: "activities",
  event: "activities", shop: "shopping", lodging: "lodging", transit: "transport", other: "other",
};
const RES_CAT: Record<ReservationType, ExpenseCategory> = {
  flight: "transport", train: "transport", bus: "transport", ferry: "transport", car_rental: "transport",
  lodging: "lodging", restaurant: "food", activity: "activities", other: "other",
};
export const itemCategory = (i: Item) => KIND_CAT[i.kind] ?? "other";
export const reservationCategory = (r: Reservation) => RES_CAT[r.type] ?? "other";

/** A cost that's on the plan but not yet an expense. */
export interface PlannedCost {
  source: "item" | "reservation";
  id: string;
  label: string;
  category: ExpenseCategory;
  minor: number;
  dayId: string | null;
}

/** An amount in trip-currency minor units: home currency at the trip's home rate, null for any other. */
function inTripMoney(amount: number, currency: string | null, t: TripBundle["trip"]): number | null {
  if (!currency || currency === t.currency) return toMinor(amount, t.currency);
  return currency === t.homeCurrency && t.homeRate ? toMinor(amount / t.homeRate, t.currency) : null;
}

/** Costs on stops and bookings that no expense points at yet, in the trip currency. */
export function plannedCosts(b: TripBundle): PlannedCost[] {
  const linkedItems = new Set(b.expenses.map((e) => e.itemId).filter(Boolean));
  const linkedRes = new Set(b.expenses.map((e) => e.reservationId).filter(Boolean));
  const dayOfPlan = new Map(b.plans.map((p) => [p.id, p.dayId]));
  const out: PlannedCost[] = [];
  for (const i of b.items) {
    const minor = i.cost ? inTripMoney(i.cost, i.costCurrency, b.trip) : null;
    if (minor != null && !linkedItems.has(i.id) && !i.reservationId)
      out.push({ source: "item", id: i.id, label: i.name, category: itemCategory(i), minor,
        dayId: i.dayPlanId ? (dayOfPlan.get(i.dayPlanId) ?? null) : null });
  }
  for (const r of b.reservations) {
    const minor = r.cost ? inTripMoney(r.cost, r.currency, b.trip) : null;
    if (minor != null && !linkedRes.has(r.id))
      out.push({ source: "reservation", id: r.id, label: r.title, category: reservationCategory(r), minor,
        dayId: b.days.find((d) => d.date && r.startAt?.startsWith(d.date))?.id ?? null });
  }
  return out;
}

export interface BudgetSummary {
  /** all in trip-currency minor units */
  spent: number;
  planned: number;
  budget: number | null;
  byCategory: Record<ExpenseCategory, { spent: number; planned: number }>;
  /** one entry per trip day, then `null` for costs before/after the trip or without a day */
  byDay: { dayId: string | null; spent: number; planned: number }[];
}

export function summarise(b: TripBundle): BudgetSummary {
  const cur = b.trip.currency;
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, { spent: 0, planned: 0 }])) as BudgetSummary["byCategory"];
  const days = new Map<string | null, { dayId: string | null; spent: number; planned: number }>(
    [...b.days].sort((x, y) => x.dayIndex - y.dayIndex).map((d) => [d.id, { dayId: d.id, spent: 0, planned: 0 }]),
  );
  days.set(null, { dayId: null, spent: 0, planned: 0 });
  const dayByDate = new Map(b.days.map((d) => [d.date, d.id]));
  let spent = 0;
  for (const e of b.expenses) {
    const v = expenseMinor(e, cur);
    spent += v;
    byCategory[e.category].spent += v;
    days.get(dayByDate.get(e.date) ?? null)!.spent += v;
  }
  let planned = 0;
  for (const p of plannedCosts(b)) {
    planned += p.minor;
    byCategory[p.category].planned += p.minor;
    (days.get(p.dayId) ?? days.get(null)!).planned += p.minor;
  }
  return {
    spent,
    planned,
    budget: b.trip.budgetAmount != null ? toMinor(b.trip.budgetAmount, cur) : null,
    byCategory,
    byDay: [...days.values()],
  };
}
