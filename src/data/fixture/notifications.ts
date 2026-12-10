/** Fixture notifications: made where the database triggers would make them (comments, joins) and when listed (the digest). */
import {
  readPrefs, startsTomorrow, tripSoonKey, tripSoonPayload, wants,
  type NotificationKind, type NotificationPayload,
} from "@/domain/notifications";
import type { Comment, TripBundle } from "@/domain/types";
import { bySortKey } from "@/lib/order";
import { RepoError, type TripRepository } from "../types";
import { me } from "./access";
import { load, save, type FixtureState, type StoredNotification } from "./store";

const CAP = 200;

function make(s: FixtureState, userId: string, kind: NotificationKind, b: TripBundle, payload: NotificationPayload, key?: string): StoredNotification | null {
  if (!wants(readPrefs(s.profiles[userId]?.notificationPrefs), kind, "inApp")) return null;
  return { id: crypto.randomUUID(), userId, kind, tripId: b.trip.id, payload, createdAt: new Date().toISOString(), readAt: null, key };
}

const add = (s: FixtureState, fresh: (StoredNotification | null)[]) =>
  [...fresh.filter((n): n is StoredNotification => !!n), ...(s.notifications ?? [])].slice(0, CAP);

/** A comment tells the people it mentions (`mentions` holds member ids) and everyone else on the trip ("comment"). */
export function commentNotifications(s: FixtureState, b: TripBundle, c: Comment): StoredNotification[] {
  const author = b.members.find((m) => m.userId === c.authorId)?.displayName ?? "";
  const item = c.itemId ? b.items.find((i) => i.id === c.itemId) : null;
  const dayN = c.dayId ? bySortKey(b.days).findIndex((d) => d.id === c.dayId) + 1 : null;
  const payload = { actor: author, trip: b.trip.title, body: c.body.slice(0, 140), stop: item?.name ?? null, day: dayN };
  return add(
    s,
    b.members
      .filter((m) => m.status === "active" && m.userId && m.userId !== c.authorId)
      .map((m) => make(s, m.userId!, c.mentions.includes(m.id) ? "mention" : "comment", b, payload)),
  );
}

/** Someone accepted an invite: tell the owner. */
export function joinedNotifications(s: FixtureState, b: TripBundle, userId: string): StoredNotification[] {
  const who = b.members.find((m) => m.userId === userId)?.displayName ?? "";
  return add(
    s,
    b.members.filter((m) => m.role === "owner" && m.userId && m.userId !== userId).map((m) => make(s, m.userId!, "joined", b, { actor: who, trip: b.trip.title })),
  );
}

type Methods = Pick<TripRepository, "listNotifications" | "markNotificationsRead" | "savePushSubscription" | "deletePushSubscription">;

export const notificationMethods: Methods = {
  async listNotifications() {
    let s = load();
    const u = me(s);
    const have = new Set((s.notifications ?? []).filter((n) => n.userId === u.id).map((n) => n.key));
    const due = s.trips
      .filter((b) => b.members.some((m) => m.userId === u.id && m.status === "active"))
      .filter((b) => startsTomorrow(b, Date.now()) && !have.has(tripSoonKey(b)))
      .map((b) => make(s, u.id, "trip_soon", b, tripSoonPayload(b), tripSoonKey(b)));
    if (due.some(Boolean)) {
      s = { ...s, notifications: add(s, due) };
      save(s);
    }
    return (s.notifications ?? [])
      .filter((n) => n.userId === u.id)
      .slice(0, 50)
      .map((n) => ({ id: n.id, kind: n.kind, tripId: n.tripId, payload: n.payload, createdAt: n.createdAt, readAt: n.readAt }));
  },
  async markNotificationsRead(ids) {
    const s = load();
    const u = me(s);
    const at = new Date().toISOString();
    const hit = (n: StoredNotification) => n.userId === u.id && !n.readAt && (ids === "all" || ids.includes(n.id));
    if (!(s.notifications ?? []).some(hit)) return;
    save({ ...s, notifications: (s.notifications ?? []).map((n) => (hit(n) ? { ...n, readAt: at } : n)) });
  },
  // the demo keeps subscriptions (one per browser) but has no server to send from
  async savePushSubscription(sub) {
    const s = load();
    const u = me(s);
    if (!/^https:\/\//.test(sub.endpoint)) throw new RepoError("invalid", "That isn't a push subscription.");
    const others = (s.pushSubscriptions ?? []).filter((x) => x.endpoint !== sub.endpoint);
    save({ ...s, pushSubscriptions: [...others, { userId: u.id, endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth }] });
  },
  async deletePushSubscription(endpoint) {
    const s = load();
    const u = me(s);
    save({ ...s, pushSubscriptions: (s.pushSubscriptions ?? []).filter((x) => !(x.endpoint === endpoint && x.userId === u.id)) });
  },
};
