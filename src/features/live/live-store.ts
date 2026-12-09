"use client";
/** Who else is on the trip right now, and the open channel (for Yjs notes). */
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import type { Presence, TripChannel } from "@/data/types";

interface Live {
  channel: TripChannel | null;
  peers: Presence[];
  set(p: Partial<Pick<Live, "channel" | "peers">>): void;
}

export const useLive = create<Live>((set) => ({
  channel: null,
  peers: [],
  set: (p) => set(p),
}));

/** Person colours (not day colours): stable per user, readable with white text. */
const PEOPLE = ["#C2255C", "#1971C2", "#2B8A3E", "#E8590C", "#6741D9", "#0C8599", "#A61E4D", "#5C940D"];
export function personColour(userId: string): string {
  let h = 0;
  for (const ch of userId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PEOPLE[h % PEOPLE.length];
}

/** peers with this stop open in their drawer */
export const useEditors = (itemId: string) =>
  useLive(useShallow((s) => s.peers.filter((p) => p.itemId === itemId)));

/**
 * After a write succeeds, nudge the others on the trip to read it back now. Row-change events
 * (Supabase: WAL → Realtime → an RLS check per subscriber) still arrive and catch everything else.
 */
export const PING = "changed";
export function pingPeers() {
  useLive.getState().channel?.send(PING, {});
}
