/** Supabase checklist writes (RLS: editors write; triggers keep everything on one trip). */
import { RepoError, type TripRepository } from "../types";
import { db, fail, rows } from "./client";

type Methods = Pick<TripRepository, "saveChecklist" | "deleteChecklist" | "saveChecklistItem" | "deleteChecklistItem">;

const gone = (done: unknown[]) => {
  if (!done.length) throw new RepoError("forbidden", "Only editors can change checklists.");
};

export const checklistMethods: Methods = {
  async saveChecklist(c) {
    const { error } = await db().from("checklists").upsert({ id: c.id, trip_id: c.tripId, day_id: c.dayId, title: c.title, kind: c.kind, sort_key: c.sortKey, slot_names: c.slotNames ?? {} });
    fail(error);
  },
  async deleteChecklist(tripId, id) {
    gone(rows(await db().from("checklists").delete().eq("trip_id", tripId).eq("id", id).select("id")));
  },
  async saveChecklistItem(tripId, checklistId, i) {
    const { error } = await db().from("checklist_items").upsert({
      id: i.id, trip_id: tripId, checklist_id: checklistId, text: i.text, done: i.done, assignee_id: i.assigneeId,
      amount: i.amount, currency: i.currency, sort_key: i.sortKey, qty: i.qty ?? 1, slot: i.slot ?? null, shop: i.shop ?? null,
    });
    fail(error);
  },
  async deleteChecklistItem(tripId, id) {
    gone(rows(await db().from("checklist_items").delete().eq("trip_id", tripId).eq("id", id).select("id")));
  },
};
