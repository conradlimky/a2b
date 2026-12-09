"use client";
/** Shared sun position for every slider on the page; applying it repaints the whole theme. */
import { useSyncExternalStore } from "react";
import { altitudeOfP, applySunTheme, P_DARK, P_LIGHT, storedSunP, sunPhase } from "./sun-theme";

let p: number | null = null;
let stored = false;
const subs = new Set<() => void>();

function ensure(): number {
  if (p != null) return p;
  const s = storedSunP();
  stored = s != null;
  p = s ?? (matchMedia("(prefers-color-scheme: dark)").matches ? P_DARK : P_LIGHT);
  applySunTheme(p, false);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
    if (!stored) setSun(e.matches ? P_DARK : P_LIGHT, false);
  });
  return p;
}

export function setSun(next: number, persist = true) {
  p = Math.min(1, Math.max(0, next));
  if (persist) stored = true;
  applySunTheme(p, persist);
  subs.forEach((f) => f());
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

/** Slider position; 0.5 on the server (the boot script has already painted the right colours). */
export function useSun(): { p: number; altitude: number; phase: string } {
  const v = useSyncExternalStore(subscribe, ensure, () => 0.5);
  const altitude = altitudeOfP(v);
  return { p: v, altitude, phase: sunPhase(altitude) };
}
