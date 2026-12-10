/** Push storage on Supabase with the secret key (server only). */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/supabase/database.types";
import { NOTIFICATION_KINDS, type NotificationKind, type NotificationPayload } from "@/domain/notifications";
import type { PushStore } from "./push";

/** older notifications are never pushed (a device that turns push on later doesn't get a backlog) */
const RECENT_MS = 6 * 3600_000;

export function pushStoreFromEnv(): PushStore | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  return process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase" && url && key ? supabasePushStore(url, key) : null;
}

export function supabasePushStore(url: string, secretKey: string): PushStore {
  const c = createClient<Database>(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const fail = (e: { message: string } | null) => {
    if (e) throw new Error(e.message);
  };
  return {
    async claim() {
      const r = await c
        .from("notifications")
        .update({ pushed_at: new Date().toISOString() })
        .is("pushed_at", null)
        .gte("created_at", new Date(Date.now() - RECENT_MS).toISOString())
        .select("id, kind, trip_id, payload, user_id");
      fail(r.error);
      const rows = (r.data ?? []).filter((x) => (NOTIFICATION_KINDS as readonly string[]).includes(x.kind));
      const users = [...new Set(rows.map((x) => x.user_id))];
      if (!users.length) return [];
      const p = await c.from("profiles").select("id, notification_prefs").in("id", users);
      fail(p.error);
      const prefs = new Map((p.data ?? []).map((x) => [x.id, x.notification_prefs]));
      return rows.map((x) => ({
        id: x.id,
        kind: x.kind as NotificationKind,
        tripId: x.trip_id,
        payload: (x.payload ?? {}) as NotificationPayload,
        userId: x.user_id,
        prefs: prefs.get(x.user_id) ?? {},
      }));
    },
    async devices(userIds) {
      const r = await c.from("push_subscriptions").select("user_id, endpoint, p256dh, auth").in("user_id", userIds);
      fail(r.error);
      return (r.data ?? []).map((x) => ({ userId: x.user_id, endpoint: x.endpoint, p256dh: x.p256dh, auth: x.auth }));
    },
    async forget(endpoints) {
      fail((await c.from("push_subscriptions").delete().in("endpoint", endpoints)).error);
    },
  };
}
