/** Fixture budget writes: expenses (with their split) and repayments, with the database's checks. */
import { splitProblem } from "@/domain/budget";
import { cleanShares, withExpense, withoutExpense, withSettlement, withoutSettlement } from "@/domain/budget-ops";
import type { TripBundle } from "@/domain/types";
import { RepoError, type TripRepository } from "../types";
import { tripFor, write } from "./access";
import { load } from "./store";

type BudgetMethods = Pick<TripRepository, "saveExpense" | "deleteExpense" | "addSettlement" | "deleteSettlement">;

const CODE = /^[A-Z]{3}$/;
function onTrip(b: TripBundle, ids: string[]) {
  const here = new Set(b.members.map((m) => m.id));
  if (ids.some((id) => !here.has(id))) throw new RepoError("invalid", "Everyone on an expense or repayment must be on the trip.");
}

export const budgetMethods: BudgetMethods = {
  async saveExpense(e) {
    const s = load();
    const { b, i } = tripFor(s, e.tripId, "editor");
    const other = s.trips.find((t) => t.trip.id !== e.tripId && t.expenses.some((x) => x.id === e.id));
    if (other) throw new RepoError("forbidden", "That expense belongs to another trip.");
    if (!(e.amount >= 0) || !(e.fxRate > 0) || !CODE.test(e.currency)) throw new RepoError("invalid", "Check the amount, currency and rate.");
    const p = splitProblem(e);
    if (p) throw new RepoError("invalid", p.kind === "nobody" ? "Pick who shares this expense." : "The split doesn't add up.");
    const clean = cleanShares(e);
    onTrip(b, [clean.paidBy, ...clean.shares.map((x) => x.memberId)]);
    write(s, i, withExpense(b, clean));
  },
  async deleteExpense(tripId, id) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    write(s, i, withoutExpense(b, id));
  },
  async addSettlement(x) {
    const s = load();
    const { b, i } = tripFor(s, x.tripId, "editor");
    if (!(x.amount > 0) || x.fromMember === x.toMember) throw new RepoError("invalid", "A repayment needs an amount and two people.");
    onTrip(b, [x.fromMember, x.toMember]);
    write(s, i, withSettlement(b, x));
  },
  async deleteSettlement(tripId, id) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    write(s, i, withoutSettlement(b, id));
  },
};
