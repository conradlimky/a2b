/** Supabase notifications: rows come from triggers and `my_due_notifications()` (the digest); people only mark them read. */
import { NOTIFICATION_KINDS, type AppNotification, type NotificationKind, type NotificationPayload } from "@/domain/notifications";
import type { TripRepository } from "../types";
import { db, fail, rows } from "./client";

type Methods = Pick<TripRepository, "listNotifications" | "markNotificationsRead" | "savePushSubscription" | "deletePushSubscription">;

const isKind = (k: string): k is NotificationKind => (NOTIFICATION_KINDS as readonly string[]).includes(k);

export const notificationMethods: Methods = {
  async listNotifications() {
    // the digest for trips starting tomorrow; harmless if it fails (the list still loads)
    await db().rpc("my_due_notifications");
    const data = rows(
      await db().from("notifications").select("id, kind, trip_id, payload, created_at, read_at").order("created_at", { ascending: false }).limit(50),
    ) as { id: string; kind: string; trip_id: string | null; payload: unknown; created_at: string; read_at: string | null }[];
    return data.flatMap((r): AppNotification[] =>
      isKind(r.kind)
        ? [{ id: r.id, kind: r.kind, tripId: r.trip_id, payload: (r.payload ?? {}) as NotificationPayload, createdAt: r.created_at, readAt: r.read_at }]
        : [],
    );
  },
  async markNotificationsRead(ids) {
    const q = db().from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    fail((await (ids === "all" ? q.not("id", "is", null) : q.in("id", ids))).error);
  },
  async savePushSubscription(s) {
    fail((await db().rpc("save_push_subscription", { p_endpoint: s.endpoint, p_p256dh: s.p256dh, p_auth: s.auth, p_user_agent: s.userAgent })).error);
  },
  async deletePushSubscription(endpoint) {
    fail((await db().from("push_subscriptions").delete().eq("endpoint", endpoint)).error);
  },
};
