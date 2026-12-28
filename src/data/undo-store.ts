/** Per-trip undo/redo stacks of trip changes (D55, D92). Newest last; at most UNDO_LIMIT each. */
import { create } from "zustand";
import { UNDO_LIMIT } from "@/domain/undo";
import type { TripChanges } from "@/domain/undo-trip";

/** How long a message with an Undo button stays: long enough to notice and reach it. */
export const UNDO_MS = 10_000;

export interface UndoLabel {
  /** message key under "undo.labels" */
  key:
    | "add" | "edit" | "move" | "delete" | "optimise" | "ai" | "import" | "shift"
    | "planAdd" | "planDelete" | "planPromote" | "planRename" | "dayEdit" | "daySwap" | "bookingAdd" | "bookingEdit" | "bookingDelete" | "repack";
  values?: Record<string, string | number>;
  /** offer "Undo" in a toast right away (moves, deletes, optimise) */
  toast?: boolean;
}

export interface UndoEntry {
  id: string;
  tripId: string;
  label: UndoLabel;
  changes: TripChanges;
}

interface State {
  past: UndoEntry[];
  future: UndoEntry[];
  /** the entry just recorded, for the toast */
  last: UndoEntry | null;
  push: (e: UndoEntry) => void;
  drop: (id: string) => void;
  /** move the newest entry of a trip from one stack to the other; returns it */
  shift: (tripId: string, from: "past" | "future") => UndoEntry | null;
  /** put an entry back where it came from after a failed undo/redo */
  unshift: (e: UndoEntry, to: "past" | "future") => void;
}

const cap = (xs: UndoEntry[]) => xs.slice(-UNDO_LIMIT);

export const useUndoStore = create<State>((set, get) => ({
  past: [],
  future: [],
  last: null,
  push: (e) => set((s) => ({ past: cap([...s.past, e]), future: s.future.filter((x) => x.tripId !== e.tripId), last: e })),
  drop: (id) => set((s) => ({ past: s.past.filter((x) => x.id !== id), last: s.last?.id === id ? null : s.last })),
  shift: (tripId, from) => {
    const list = get()[from];
    const k = list.findLastIndex((x) => x.tripId === tripId);
    if (k < 0) return null;
    const e = list[k];
    const to = from === "past" ? "future" : "past";
    set((s) => ({ [from]: s[from].filter((_, i) => i !== k), [to]: cap([...s[to], e]) }) as Partial<State>);
    return e;
  },
  unshift: (e, to) => {
    const from = to === "past" ? "future" : "past";
    set((s) => ({ [from]: s[from].filter((x) => x.id !== e.id), [to]: cap([...s[to], e]) }) as Partial<State>);
  },
}));
