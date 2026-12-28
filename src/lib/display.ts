/**
 * How this person reads distances and times (Settings). Only what's drawn goes through here: saved
 * times stay "HH:MM" and distances metres. The planner starts afresh when a setting changes.
 */
import { fmtHM, parseHM } from "./time";

export interface Display {
  units: "km" | "mi";
  timeFormat: "12" | "24";
}

export const DEFAULT_DISPLAY: Display = { units: "km", timeFormat: "24" };
let display = DEFAULT_DISPLAY;

/** Browser only: on the server everyone would share it. */
export function setDisplay({ units, timeFormat }: Display) {
  if (typeof window !== "undefined") display = { units, timeFormat };
}

/** Minutes after midnight as a clock time: "15:30" or "3:30 pm". */
export function clock(min: number): string {
  const hm = fmtHM(min);
  if (display.timeFormat === "24") return hm;
  const h = Number(hm.slice(0, 2));
  return `${h % 12 || 12}${hm.slice(2)}\u00a0${h < 12 ? "am" : "pm"}`;
}

/** A saved "HH:MM" as a clock time. */
export const clockText = (hm: string | null | undefined): string => {
  const m = parseHM(hm);
  return m == null ? "" : clock(m);
};

export function fmtKm(meters: number): string {
  if (display.units === "mi") {
    const mi = meters / 1609.344;
    return mi < 0.1 ? `${Math.round((meters * 3.28084) / 50) * 50} ft` : `${mi.toFixed(mi < 9.5 ? 1 : 0)} mi`;
  }
  return meters < 950 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(meters < 9500 ? 1 : 0)} km`;
}
