"use client";
/** Budget writes, optimistic like the rest of the planner. */
import { cleanShares, withExpense, withoutExpense, withSettlement, withoutSettlement } from "@/domain/budget-ops";
import type { Expense, Settlement } from "@/domain/types";
import { repository } from ".";
import { useTripMutation } from "./hooks";

export const useSaveExpense = (tripId: string) =>
  useTripMutation<Expense>(tripId, (e) => repository().saveExpense(e), (b, e) => withExpense(b, cleanShares(e)));

export const useDeleteExpense = (tripId: string) =>
  useTripMutation<string>(tripId, (id) => repository().deleteExpense(tripId, id), withoutExpense, (id, b) => ({
    key: "delete",
    values: { name: b.expenses.find((e) => e.id === id)?.description ?? "" },
    toast: true,
  }));

export const useAddSettlement = (tripId: string) =>
  useTripMutation<Settlement>(tripId, (s) => repository().addSettlement(s), withSettlement);

export const useDeleteSettlement = (tripId: string) =>
  useTripMutation<string>(tripId, (id) => repository().deleteSettlement(tripId, id), withoutSettlement);
