/**
 * The expense form's state as strings, and how it becomes an Expense. Per-person values mean
 * different things per split type: equal (included or not), exact (amount), percent, shares.
 */
import { isCurrency, owed, parseAmount, splitProblem, toMinor } from "@/domain/budget";
import { localDate } from "@/domain/today";
import type { Expense, ExpenseCategory, Member, SplitType, TripBundle } from "@/domain/types";

export interface ExpenseDraft {
  id: string | null;
  description: string;
  amount: string;
  currency: string;
  rate: string;
  rateNote: string;
  category: ExpenseCategory;
  date: string;
  paidBy: string;
  splitType: SplitType;
  /** memberId → value as typed ("1"/"0" for equal) */
  values: Record<string, string>;
  itemId: string | null;
  reservationId: string | null;
}

const people = (b: TripBundle): Member[] => b.members.filter((m) => m.status === "active");

export function newExpenseDraft(b: TripBundle, me: string | null, over: Partial<ExpenseDraft> = {}): ExpenseDraft {
  const ps = people(b);
  const payer = ps.find((m) => m.userId === me)?.id ?? ps[0]?.id ?? "";
  return {
    id: null, description: "", amount: "", currency: b.trip.currency, rate: over.currency && over.currency !== b.trip.currency ? "" : "1", rateNote: "", category: "other",
    date: b.trip.startDate && localDate() < b.trip.startDate ? b.trip.startDate : localDate(), paidBy: payer, splitType: "equal",
    values: Object.fromEntries(ps.map((m) => [m.id, "1"])), itemId: null, reservationId: null, ...over,
  };
}

export function expenseToDraft(e: Expense, b: TripBundle): ExpenseDraft {
  const v = new Map(e.shares.map((s) => [s.memberId, s.value]));
  return {
    id: e.id, description: e.description, amount: String(e.amount), currency: e.currency, rate: String(e.fxRate), rateNote: "",
    category: e.category, date: e.date, paidBy: e.paidBy, splitType: e.splitType,
    values: Object.fromEntries(people(b).map((m) => [m.id, e.splitType === "equal" ? (v.get(m.id) ? "1" : "0") : String(v.get(m.id) ?? "")])),
    itemId: e.itemId, reservationId: e.reservationId,
  };
}

/** Starting values when the split type changes: everyone in, an even split of what's there. */
export function resetValues(d: ExpenseDraft, b: TripBundle, type: SplitType): Record<string, string> {
  const ps = people(b);
  const n = ps.length || 1;
  const amount = parseAmount(d.amount) || 0;
  const even = (total: number, digits: number) => {
    const parts = ps.map(() => Math.floor((total * 10 ** digits) / n) / 10 ** digits);
    parts[0] = Math.round((total - parts.slice(1).reduce((s, x) => s + x, 0)) * 10 ** digits) / 10 ** digits;
    return parts;
  };
  const vals = type === "equal" || type === "shares" ? ps.map(() => 1) : type === "percent" ? even(100, 2) : even(amount, 2);
  return Object.fromEntries(ps.map((m, i) => [m.id, String(vals[i])]));
}

export function draftToExpense(d: ExpenseDraft, tripId: string, tripCurrency: string): Expense {
  return {
    id: d.id ?? crypto.randomUUID(), tripId, description: d.description.trim(), amount: parseAmount(d.amount), currency: d.currency,
    fxRate: d.currency === tripCurrency ? 1 : parseAmount(d.rate), category: d.category, date: d.date, paidBy: d.paidBy, splitType: d.splitType,
    shares: Object.entries(d.values).map(([memberId, v]) => ({ memberId, value: d.splitType === "equal" ? (v === "1" ? 1 : 0) : parseAmount(v) || 0 })),
    itemId: d.itemId, reservationId: d.reservationId,
  };
}

export type DraftCheck =
  | { ok: true; each: Map<string, number> }
  | { ok: false; reason: "description" | "amount" | "currency" | "rate" | "nobody" | "exact" | "percent"; diff?: number };

/** Live check under the form, with each person's part (trip-currency minor units) when it adds up. */
export function checkDraft(d: ExpenseDraft, tripCurrency: string): DraftCheck {
  if (!d.description.trim()) return { ok: false, reason: "description" };
  const amount = parseAmount(d.amount);
  if (!isCurrency(d.currency)) return { ok: false, reason: "currency" };
  if (!(toMinor(amount, d.currency) > 0)) return { ok: false, reason: "amount" };
  if (d.currency !== tripCurrency && !(parseAmount(d.rate) > 0)) return { ok: false, reason: "rate" };
  const e = draftToExpense(d, "", tripCurrency);
  const p = splitProblem(e);
  if (p) return p.kind === "nobody" ? { ok: false, reason: "nobody" } : { ok: false, reason: p.kind, diff: p.diff };
  return { ok: true, each: owed(e, tripCurrency) };
}

export const amountMinor = (d: ExpenseDraft, tripCurrency: string) => toMinor((parseAmount(d.amount) || 0) * (parseAmount(d.rate) || 0), tripCurrency);
