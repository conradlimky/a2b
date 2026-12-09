/**
 * Supabase Realtime: one channel per trip. Row changes (postgres_changes, filtered by trip and
 * checked against RLS per subscriber), presence keyed by user, and broadcast for Yjs updates.
 */
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { Presence, RealtimeApi, TripChannel } from "../types";
import { db } from "./client";

const TABLES = ["trip_members", "days", "day_plans", "lists", "items", "reservations", "attachments",
  "expenses", "expense_shares", "checklists", "checklist_items", "comments", "activity_log"];

export const supabaseRealtime: RealtimeApi = {
  join(tripId, me) {
    const changes = new Set<() => void>();
    const peersSubs = new Set<(p: Presence[]) => void>();
    const handlers = new Map<string, Set<(p: Record<string, unknown>) => void>>();
    let state: Presence = { userId: me.userId, name: me.name, itemId: null, dayId: null };
    let joined = false;
    const ch: RealtimeChannel = db().channel(`trip:${tripId}`, {
      config: { presence: { key: me.userId }, broadcast: { self: false } },
    });
    const fire = () => changes.forEach((f) => f());
    for (const table of TABLES)
      ch.on("postgres_changes", { event: "*", schema: "public", table, filter: `trip_id=eq.${tripId}` }, fire);
    ch.on("postgres_changes", { event: "*", schema: "public", table: "trips", filter: `id=eq.${tripId}` }, fire);
    ch.on("presence", { event: "sync" }, () => {
      const all = Object.values(ch.presenceState<Presence>()).map((xs) => xs[0]).filter(Boolean);
      const peers = all.filter((p) => p.userId !== me.userId);
      peersSubs.forEach((f) => f(peers));
    });
    ch.on("broadcast", { event: "*" }, (msg) => {
      handlers.get(msg.event)?.forEach((f) => f((msg.payload ?? {}) as Record<string, unknown>));
    });
    // Row changes are filtered by RLS as the subscriber, so join with the user's token: a channel
    // joined before the session is restored runs as anon and silently gets no row changes.
    let closed = false;
    void db()
      .auth.getSession()
      .then(({ data }) => db().realtime.setAuth(data.session?.access_token ?? null))
      .then(() => {
        if (closed) return;
        ch.subscribe((status) => {
          if (status === "SUBSCRIBED") {
            joined = true;
            void ch.track(state);
          }
        });
      });
    const channel: TripChannel = {
      onChange(cb) {
        changes.add(cb);
        return () => changes.delete(cb);
      },
      onPresence(cb) {
        peersSubs.add(cb);
        return () => peersSubs.delete(cb);
      },
      track(p) {
        state = { ...state, ...p };
        if (joined) void ch.track(state);
      },
      send(event, payload) {
        void ch.send({ type: "broadcast", event, payload });
      },
      on(event, cb) {
        if (!handlers.has(event)) handlers.set(event, new Set());
        handlers.get(event)!.add(cb);
        return () => handlers.get(event)?.delete(cb);
      },
      close() {
        closed = true;
        void db().removeChannel(ch);
      },
    };
    return channel;
  },
};
