/** Supabase budget writes: `save_expense` RPC (expense + split in one transaction), repayments as rows. */
import { RepoError, type TripRepository } from "../types";
import { db, fail, rows } from "./client";

type BudgetMethods = Pick<TripRepository, "saveExpense" | "deleteExpense" | "addSettlement" | "deleteSettlement">;

export const budgetMethods: BudgetMethods = {
  async saveExpense(e) {
    const { error } = await db().rpc("save_expense", {
      p: {
        id: e.id, trip_id: e.tripId, description: e.description, amount: e.amount, currency: e.currency,
        fx_rate: e.fxRate, category: e.category, date: e.date, paid_by: e.paidBy, split_type: e.splitType,
        item_id: e.itemId, reservation_id: e.reservationId,
        shares: e.shares.map((s) => ({ member_id: s.memberId, value: s.value })),
      },
    });
    fail(error);
  },
  async deleteExpense(tripId, id) {
    const done = rows(await db().from("expenses").delete().eq("trip_id", tripId).eq("id", id).select("id"));
    if (!done.length) throw new RepoError("forbidden", "Only editors can remove expenses.");
  },
  async addSettlement(s) {
    const { error } = await db().from("settlements").insert({
      id: s.id, trip_id: s.tripId, from_member: s.fromMember, to_member: s.toMember,
      amount: s.amount, currency: s.currency, settled_at: s.settledAt,
    });
    fail(error);
  },
  async deleteSettlement(tripId, id) {
    const done = rows(await db().from("settlements").delete().eq("trip_id", tripId).eq("id", id).select("id"));
    if (!done.length) throw new RepoError("forbidden", "Only editors can remove repayments.");
  },
};
