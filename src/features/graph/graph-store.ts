"use client";
/** The graph mode: one remembered choice shared by every day card, and one for Conditions (D66). */
import { create } from "zustand";
import { GRAPH_MODES, type GraphMode } from "@/domain/day-graph";

const KEY = { card: "a2b.graph.card", conditions: "a2b.graph.conditions" } as const;
export type GraphPlace = keyof typeof KEY;

interface State {
  card: GraphMode;
  conditions: GraphMode;
  hydrated: boolean;
  set(place: GraphPlace, mode: GraphMode): void;
  hydrate(): void;
}

const read = (k: string): GraphMode | null => {
  try {
    const v = localStorage.getItem(k) as GraphMode | null;
    return v && GRAPH_MODES.includes(v) ? v : null;
  } catch {
    return null;
  }
};

export const useGraphStore = create<State>((set, get) => ({
  card: "weather",
  conditions: "weather",
  hydrated: false,
  set(place, mode) {
    set({ [place]: mode } as Partial<State>);
    try {
      localStorage.setItem(KEY[place], mode);
    } catch {}
  },
  // after mount, so the server and the first client frame agree
  hydrate() {
    if (get().hydrated) return;
    set({ hydrated: true, card: read(KEY.card) ?? "weather", conditions: read(KEY.conditions) ?? "weather" });
  },
}));
