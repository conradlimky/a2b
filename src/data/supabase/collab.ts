/** Supabase collaboration: members (RPCs for ownership and invites), comments, activity, share links. */
import type { TripBundle } from "@/domain/types";
import { RepoError, type TripRepository } from "../types";
import { db, fail, rows } from "./client";
import * as M from "./mappers";

type CollabMethods = Pick<
  TripRepository,
  | "setMemberRole" | "transferOwnership" | "leaveTrip" | "invitePreview" | "acceptInvite"
  | "addComment" | "updateComment" | "deleteComment" | "listActivity" | "setSharing" | "getSharedTrip"
>;

type Rows = Record<string, unknown>[];

export const collabMethods: CollabMethods = {
  async setMemberRole(tripId, memberId, role) {
    const done = rows(await db().from("trip_members").update({ role }).eq("trip_id", tripId).eq("id", memberId).neq("role", "owner").select("id"));
    if (!done.length) throw new RepoError("forbidden", "Only the owner can change roles.");
  },
  async transferOwnership(tripId, memberId) {
    fail((await db().rpc("transfer_ownership", { p_trip: tripId, p_member: memberId })).error);
  },
  async leaveTrip(tripId) {
    fail((await db().rpc("leave_trip", { p_trip: tripId })).error);
  },
  async invitePreview(token) {
    const { data, error } = await db().rpc("invite_preview", { p_token: token });
    fail(error);
    const v = data as { trip_id: string; title: string; role: "editor" | "viewer"; email: string; owner: string } | null;
    return v ? { tripId: v.trip_id, title: v.title, role: v.role, email: v.email, owner: v.owner ?? "" } : null;
  },
  async acceptInvite(token) {
    const { data, error } = await db().rpc("accept_invite", { p_token: token });
    if (error?.code === "P0002") throw new RepoError("not_found", error.message);
    fail(error);
    return data as string;
  },
  async addComment(c) {
    fail((await db().from("comments").insert({
      id: c.id, trip_id: c.tripId, item_id: c.itemId, day_id: c.dayId, body: c.body, mentions: c.mentions,
    })).error);
  },
  async updateComment(tripId, id, { body, mentions }) {
    const done = rows(await db().from("comments").update({ body, mentions }).eq("trip_id", tripId).eq("id", id).select("id"));
    if (!done.length) throw new RepoError("forbidden", "You can only change your own comments.");
  },
  async deleteComment(tripId, id) {
    const done = rows(await db().from("comments").delete().eq("trip_id", tripId).eq("id", id).select("id"));
    if (!done.length) throw new RepoError("forbidden", "You can only delete your own comments.");
  },
  async listActivity(tripId, limit = 50) {
    return rows(await db().from("activity_log").select("*").eq("trip_id", tripId).order("created_at", { ascending: false }).limit(limit)).map(M.toActivity);
  },
  async setSharing(tripId, on) {
    const { data, error } = await db().rpc("set_trip_sharing", { p_trip: tripId, p_on: on });
    fail(error);
    return (data as string | null) ?? null;
  },
  async getSharedTrip(token) {
    const { data, error } = await db().rpc("get_shared_trip", { p_token: token });
    fail(error);
    if (!data) return null;
    const j = data as Record<string, unknown>;
    const r = (k: string) => (j[k] ?? []) as Rows;
    const bundle: TripBundle = {
      trip: M.toTrip(j.trip as never),
      members: r("members").map((x) => M.toMember(x as never)),
      days: r("days").map((x) => M.toDay(x as never)),
      plans: r("plans").map((x) => M.toPlan(x as never)),
      items: r("items").map((x) => M.toItem({ notes_ydoc: null, ...x } as never)),
      reservations: r("reservations").map((x) => M.toReservation(x as never)),
      attachments: [],
      comments: [],
      expenses: [],
      settlements: [],
      checklists: [],
    };
    return bundle;
  },
};
