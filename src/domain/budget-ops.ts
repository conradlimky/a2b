/** Expense and repayment writes on a bundle: the optimistic update and the demo backend share them. */
import type { Expense, Settlement, TripBundle } from "./types";

export const withExpense = (b: TripBundle, e: Expense): TripBundle => ({
  ...b,
  expenses: b.expenses.some((x) => x.id === e.id) ? b.expenses.map((x) => (x.id === e.id ? e : x)) : [...b.expenses, e],
});
export const withoutExpense = (b: TripBundle, id: string): TripBundle => ({ ...b, expenses: b.expenses.filter((x) => x.id !== id) });
export const withSettlement = (b: TripBundle, s: Settlement): TripBundle => ({ ...b, settlements: [...b.settlements, s] });
export const withoutSettlement = (b: TripBundle, id: string): TripBundle => ({ ...b, settlements: b.settlements.filter((x) => x.id !== id) });

/** Only positive shares are kept (as the database does). */
export const cleanShares = (e: Expense): Expense => ({ ...e, shares: e.shares.filter((s) => s.value > 0) });
