/** Digest storage on Supabase with the secret key (server only). */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/supabase/database.types";
import { NOTIFICATION_KINDS, type NotificationKind, type NotificationPayload } from "@/domain/notifications";
import type { DigestStore, PendingEmail } from "./digest";

const RECENT_MS = 2 * 86_400_000;

export function digestStoreFromEnv(): DigestStore | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  return process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase" && url && key ? supabaseDigestStore(url, key) : null;
}

export function supabaseDigestStore(url: string, secretKey: string): DigestStore {
  const c = createClient<Database>(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const fail = (e: { message: string } | null) => {
    if (e) throw new Error(e.message);
  };
  return {
    async makeDue(now) {
      const r = await c.rpc("notify_trips_starting", { p_now: now.toISOString() });
      fail(r.error);
      return Number(r.data ?? 0);
    },
    async pending() {
      const r = await c
        .from("notifications")
        .select("id, kind, trip_id, payload, user_id")
        .is("emailed_at", null)
        .gte("created_at", new Date(Date.now() - RECENT_MS).toISOString())
        .order("created_at", { ascending: false })
        .limit(500);
      fail(r.error);
      const rows = (r.data ?? []).filter((x) => (NOTIFICATION_KINDS as readonly string[]).includes(x.kind));
      const users = [...new Set(rows.map((x) => x.user_id))];
      if (!users.length) return [];
      const p = await c.from("profiles").select("id, notification_prefs").in("id", users);
      fail(p.error);
      const prefs = new Map((p.data ?? []).map((x) => [x.id, x.notification_prefs]));
      const emails = new Map<string, string>();
      for (const id of users) {
        const u = await c.auth.admin.getUserById(id);
        if (u.data.user?.email) emails.set(id, u.data.user.email);
      }
      return rows.map((x): PendingEmail => ({
        id: x.id,
        kind: x.kind as NotificationKind,
        tripId: x.trip_id,
        payload: (x.payload ?? {}) as NotificationPayload,
        email: emails.get(x.user_id) ?? "",
        prefs: prefs.get(x.user_id) ?? {},
      }));
    },
    async markEmailed(ids) {
      for (let i = 0; i < ids.length; i += 100)
        fail((await c.from("notifications").update({ emailed_at: new Date().toISOString() }).in("id", ids.slice(i, i + 100))).error);
    },
  };
}
