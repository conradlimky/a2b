"use client";
/** The current time, shared by every reader and refreshed every 30 s (enough for "Leave by"). */
import { useSyncExternalStore } from "react";

const subs = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let now = 0;

function subscribe(cb: () => void) {
  subs.add(cb);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      subs.forEach((f) => f());
    }, 30_000);
  }
  return () => {
    subs.delete(cb);
    if (!subs.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const snapshot = () => now || (now = Date.now());

/** Epoch ms; 0 during server rendering. */
export const useNow = () => useSyncExternalStore(subscribe, snapshot, () => 0);
