/** Opens the expense form from anywhere in the planner (Budget tab, a stop, a booking). */
import { create } from "zustand";
import type { Expense } from "@/domain/types";
import type { ExpenseDraft } from "./expense-draft";

type Open = { expense: Expense } | { prefill: Partial<ExpenseDraft> };
export const useExpenseSheet = create<{ open: Open | null; show: (o: Open) => void; close: () => void }>((set) => ({
  open: null,
  show: (open) => set({ open }),
  close: () => set({ open: null }),
}));
