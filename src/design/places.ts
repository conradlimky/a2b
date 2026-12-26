/**
 * The colour of every place in the app: one flat ground each, like the rooms of a dolls' house.
 * `ink` is the text colour on that ground by day; after dark every ground deepens (--dusk) and the text is white.
 */
import type { CSSProperties } from "react";
import type { PlannerTab } from "@/features/planner/ui-store";
import { mix } from "@/lib/colour";

export const INK = "#14163a";
export interface Place {
  ground: string;
  ink: string;
}
const dark = (ground: string): Place => ({ ground, ink: "#ffffff" });
const light = (ground: string): Place => ({ ground, ink: INK });

export const BELT = light("#ffc629");
/** pages outside a trip */
export const PAGE = {
  signIn: light("#ffc629"),
  settings: light("#b9a5ff"),
  explore: light("#7cc8ff"),
  journal: light("#ffd23f"),
  invite: light("#ff9cc2"),
  lost: light("#ff9a4d"),
} satisfies Record<string, Place>;
export const SECTION: Record<PlannerTab, Place> = {
  overview: light("#ff9a4d"),
  itinerary: dark("#5a43cf"),
  today: dark("#1a6fc0"),
  log: dark("#b8243a"),
  budget: dark("#0c7a58"),
  checklists: light("#b9a5ff"),
  packing: light("#ff9cc2"),
  shopping: dark("#0b7a6a"),
  journal: light("#ffd23f"),
  conditions: light("#7cc8ff"),
};

/** A trip's suitcase colour, the same everywhere it appears. */
const CASES = ["#d92a3a", "#0f9d76", "#1f7fd6", "#ff6a3c", "#7a4be0", "#ef2f86", "#14a3b8", "#3a3f6b"];
export function caseColour(tripId: string): string {
  let h = 7;
  for (const c of tripId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CASES[h % CASES.length];
}
/** The ground an open case lies on: its own colour, much paler. */
export const caseGround = (tripId: string): Place => light(mix(caseColour(tripId), "#ffffff", 0.56));

/** Sets a place's ground on an element; use with the `ground` class (globals.css). */
export const groundStyle = (p: Place) => ({ "--ground": p.ground, "--ground-ink": p.ink }) as CSSProperties;
