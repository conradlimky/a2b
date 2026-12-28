/** Rows → domain for expenses, repayments and checklists (re-exported from mappers.ts). */
import { cleanLink } from "@/domain/product-link";
import type { Checklist, Expense, Settlement } from "@/domain/types";
import type { Row } from "./mappers";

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
  slotNames: (r.slot_names ?? {}) as Record<string, string>,
  items: items
    .filter((i) => i.checklist_id === r.id)
    .map((i) => ({
      id: i.id,
      text: i.text,
      done: i.done,
      assigneeId: i.assignee_id,
      amount: i.amount,
      currency: i.currency,
      sortKey: i.sort_key,
      qty: i.qty,
      slot: i.slot,
      shop: i.shop,
      link: cleanLink(i.link),
    })),
});
