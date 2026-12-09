/** Supabase planner writes: batched item moves and Plan A promotion via RPCs, day and plan patches. */
import type { ItemUpdate } from "@/domain/plan-ops";
import { RepoError, type TripRepository } from "../types";
import { db, defined, fail, rows } from "./client";
import { itemPatchRow } from "./mappers";

type PlannerMethods = Pick<
  TripRepository,
  "updateItems" | "updateDay" | "addPlan" | "updatePlan" | "promotePlan" | "deletePlan"
>;

const PLACEMENT = new Set(["dayPlanId", "listId", "sortKey"]);
const isPlacement = (u: ItemUpdate) =>
  Object.keys(u.patch).every((k) => PLACEMENT.has(k)) && "sortKey" in u.patch;

/** an update/delete that matched no row was refused by RLS (or the row is gone) */
const changed = (done: unknown[]) => {
  if (!done.length) throw new RepoError("forbidden", "Only editors can change this trip.");
};

export const plannerMethods: PlannerMethods = {
  async updateItems(tripId, updates) {
    if (!updates.length) return;
    if (updates.every(isPlacement)) {
      const p = updates.map((u) => ({
        id: u.id,
        day_plan_id: u.patch.dayPlanId ?? "",
        list_id: u.patch.listId ?? "",
        sort_key: u.patch.sortKey!,
      }));
      fail((await db().rpc("move_items", { p_trip: tripId, p })).error);
      return;
    }
    for (const u of updates)
      changed(rows(await db().from("items").update(itemPatchRow(u.patch)).eq("trip_id", tripId).eq("id", u.id).select("id")));
  },
  async updateDay(tripId, dayId, patch) {
    const row = defined({
      colour: patch.colour,
      title: patch.title,
      notes: patch.notes,
      notes_ydoc: patch.notesYdoc,
      collapsed: patch.collapsed,
      hidden_on_map: patch.hiddenOnMap,
    });
    changed(rows(await db().from("days").update(row).eq("trip_id", tripId).eq("id", dayId).select("id")));
  },
  async addPlan(plan) {
    const res = await db().from("day_plans").insert({
      id: plan.id,
      trip_id: plan.tripId,
      day_id: plan.dayId,
      label: plan.label,
      title: plan.title,
      is_primary: false,
      hidden_on_map: plan.hiddenOnMap,
      sort_key: plan.sortKey,
    });
    fail(res.error);
  },
  async updatePlan(tripId, planId, patch) {
    const row = defined({ title: patch.title, hidden_on_map: patch.hiddenOnMap });
    changed(rows(await db().from("day_plans").update(row).eq("trip_id", tripId).eq("id", planId).select("id")));
  },
  async promotePlan(_tripId, planId) {
    fail((await db().rpc("promote_plan", { p_plan: planId })).error);
  },
  async deletePlan(tripId, planId) {
    changed(rows(await db().from("day_plans").delete().eq("trip_id", tripId).eq("id", planId).eq("is_primary", false).select("id")));
  },
};
