/** Fixture collaboration: roles, ownership, invites, comments, activity and share links. */
import { newShareToken, redactForShare } from "@/domain/share";
import { RepoError, type TripRepository } from "../types";
import { me, tripFor, write } from "./access";
import { load } from "./store";
import { commentNotifications, joinedNotifications } from "./notifications";

type CollabMethods = Pick<
  TripRepository,
  | "setMemberRole" | "transferOwnership" | "leaveTrip" | "invitePreview" | "acceptInvite"
  | "addComment" | "updateComment" | "deleteComment" | "listActivity" | "setSharing" | "getSharedTrip"
>;

function findInvite(token: string) {
  const s = load();
  for (let i = 0; i < s.trips.length; i++) {
    const m = s.trips[i].members.find((x) => x.status === "pending" && x.inviteToken === token);
    if (m) return { s, i, b: s.trips[i], m };
  }
  return null;
}

export const collabMethods: CollabMethods = {
  async setMemberRole(tripId, memberId, role) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "owner");
    const m = b.members.find((x) => x.id === memberId);
    if (!m) throw new RepoError("not_found", "That person isn't on this trip.");
    if (m.role === "owner" || (role as string) === "owner") throw new RepoError("forbidden", "Hand the trip over to change its owner.");
    write(s, i, { ...b, members: b.members.map((x) => (x.id === memberId ? { ...x, role } : x)) });
  },
  async transferOwnership(tripId, memberId) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "owner");
    const to = b.members.find((x) => x.id === memberId && x.status === "active" && x.userId && x.role !== "owner");
    if (!to) throw new RepoError("invalid", "Pick someone who has joined the trip.");
    write(s, i, {
      ...b,
      members: b.members.map((x) => (x.id === memberId ? { ...x, role: "owner" } : x.role === "owner" ? { ...x, role: "editor" } : x)),
    });
  },
  async leaveTrip(tripId) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "viewer");
    const u = me(s);
    if (b.members.some((m) => m.userId === u.id && m.role === "owner"))
      throw new RepoError("forbidden", "Hand the trip to someone else before leaving.");
    write(s, i, { ...b, members: b.members.filter((m) => m.userId !== u.id) });
  },
  async invitePreview(token) {
    const f = findInvite(token);
    if (!f) return null;
    const owner = f.b.members.find((m) => m.role === "owner")?.displayName ?? "";
    return { tripId: f.b.trip.id, title: f.b.trip.title, role: f.m.role, email: f.m.inviteEmail ?? "", owner };
  },
  async acceptInvite(token) {
    const f = findInvite(token);
    if (!f) throw new RepoError("not_found", "This invite has been used or withdrawn.");
    const u = me(f.s);
    if (u.email.toLowerCase() !== (f.m.inviteEmail ?? "").toLowerCase())
      throw new RepoError("forbidden", `This invite is for ${f.m.inviteEmail}.`);
    const already = f.b.members.some((m) => m.userId === u.id);
    const members = already
      ? f.b.members.filter((m) => m.id !== f.m.id)
      : f.b.members.map((m) => (m.id === f.m.id ? { ...m, userId: u.id, status: "active" as const, inviteToken: null, displayName: u.name || m.displayName } : m));
    const next = { ...f.b, members };
    write(f.s, f.i, next, already ? {} : { notifications: joinedNotifications(f.s, next, u.id) });
    return f.b.trip.id;
  },
  async addComment(c) {
    const s = load();
    const { b, i } = tripFor(s, c.tripId, "viewer");
    const u = me(s);
    if (c.authorId !== u.id) throw new RepoError("forbidden", "You can only comment as yourself.");
    if (!c.body.trim() || c.body.length > 4000) throw new RepoError("invalid", "Comments are 1 to 4,000 characters.");
    if (c.itemId ? !b.items.some((x) => x.id === c.itemId) : !b.days.some((d) => d.id === c.dayId))
      throw new RepoError("not_found", "That stop or day is gone.");
    write(s, i, { ...b, comments: [...b.comments, c] }, { notifications: commentNotifications(s, b, c) });
  },
  async updateComment(tripId, id, { body, mentions }) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "viewer");
    if (b.comments.find((x) => x.id === id)?.authorId !== me(s).id) throw new RepoError("forbidden", "You can only change your own comments.");
    if (!body.trim() || body.length > 4000) throw new RepoError("invalid", "Comments are 1 to 4,000 characters.");
    write(s, i, { ...b, comments: b.comments.map((x) => (x.id === id ? { ...x, body, mentions } : x)) });
  },
  async deleteComment(tripId, id) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "viewer");
    const u = me(s);
    const c = b.comments.find((x) => x.id === id);
    if (!c) return;
    const owner = b.members.some((m) => m.userId === u.id && m.role === "owner");
    if (c.authorId !== u.id && !owner) throw new RepoError("forbidden", "You can only delete your own comments.");
    write(s, i, { ...b, comments: b.comments.filter((x) => x.id !== id) });
  },
  async listActivity(tripId, limit = 50) {
    const s = load();
    tripFor(s, tripId, "viewer");
    return (s.activity?.[tripId] ?? []).slice(0, limit);
  },
  async setSharing(tripId, on) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "owner");
    const token = on ? (b.trip.shareToken ?? newShareToken()) : null;
    write(s, i, { ...b, trip: { ...b.trip, visibility: on ? "link" : "private", shareToken: token } });
    return token;
  },
  async getSharedTrip(token) {
    const b = load().trips.find((x) => x.trip.visibility === "link" && x.trip.shareToken === token);
    return b ? redactForShare(b) : null;
  },
};
