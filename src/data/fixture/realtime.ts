/**
 * Demo Realtime: other tabs of this browser are the "other people". Data changes come from the
 * store's bus; presence and broadcast use one BroadcastChannel per trip. Peers send a heartbeat
 * and drop out when it stops.
 */
import type { Presence, RealtimeApi, TripChannel } from "../types";
import { onFixtureChange } from "./store";

const BEAT_MS = 2000;
const GONE_MS = 6000;

type Msg =
  | { kind: "presence"; from: string; p: Presence }
  | { kind: "hello"; from: string }
  | { kind: "leave"; from: string }
  | { kind: "event"; from: string; event: string; payload: Record<string, unknown> };

export const fixtureRealtime: RealtimeApi = {
  join(tripId, me) {
    const tab = crypto.randomUUID();
    const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(`a2b-trip-${tripId}`) : null;
    const peers = new Map<string, { p: Presence; at: number }>();
    const peerSubs = new Set<(p: Presence[]) => void>();
    const handlers = new Map<string, Set<(p: Record<string, unknown>) => void>>();
    let state: Presence = { userId: me.userId, name: me.name, itemId: null, dayId: null };
    const post = (m: Msg) => bc?.postMessage(m);
    const emit = () => {
      // one entry per person (the most recent of their tabs), never yourself
      const byUser = new Map<string, Presence>();
      [...peers.values()].sort((a, b) => a.at - b.at).forEach(({ p }) => p.userId !== me.userId && byUser.set(p.userId, p));
      const list = [...byUser.values()];
      peerSubs.forEach((f) => f(list));
    };
    if (bc)
      bc.onmessage = (e: MessageEvent<Msg>) => {
        const m = e.data;
        if (m.kind === "presence") {
          peers.set(m.from, { p: m.p, at: Date.now() });
          emit();
        } else if (m.kind === "hello") post({ kind: "presence", from: tab, p: state });
        else if (m.kind === "leave") {
          peers.delete(m.from);
          emit();
        } else if (m.kind === "event") handlers.get(m.event)?.forEach((f) => f(m.payload));
      };
    post({ kind: "hello", from: tab });
    post({ kind: "presence", from: tab, p: state });
    const beat = setInterval(() => {
      post({ kind: "presence", from: tab, p: state });
      const now = Date.now();
      let dropped = false;
      for (const [k, v] of peers) if (now - v.at > GONE_MS) dropped = peers.delete(k) || dropped;
      if (dropped) emit();
    }, BEAT_MS);
    const leave = () => post({ kind: "leave", from: tab });
    window.addEventListener("pagehide", leave);

    const channel: TripChannel = {
      onChange(cb) {
        return onFixtureChange((trips) => (!trips || trips.includes(tripId)) && cb());
      },
      onPresence(cb) {
        peerSubs.add(cb);
        return () => peerSubs.delete(cb);
      },
      track(p) {
        state = { ...state, ...p };
        post({ kind: "presence", from: tab, p: state });
      },
      send(event, payload) {
        post({ kind: "event", from: tab, event, payload });
      },
      on(event, cb) {
        if (!handlers.has(event)) handlers.set(event, new Set());
        handlers.get(event)!.add(cb);
        return () => handlers.get(event)?.delete(cb);
      },
      close() {
        clearInterval(beat);
        leave();
        window.removeEventListener("pagehide", leave);
        bc?.close();
      },
    };
    return channel;
  },
};
