/**
 * The colour and the print of every place in the app, like the wallpaper in the rooms of a dolls' house.
 * The prints are drawn by scripts/gen-patterns.mjs; by day they only ever move away from the text's colour.
 * `ink` is the text colour on that ground by day; after dark each has its own `night` colour, which deepens with the sun (--dusk), and the text is white.
 */
import type { CSSProperties } from "react";
import type { PlannerTab } from "@/features/planner/ui-store";
import { mix } from "@/lib/colour";

export const INK = "#14163a";
/** each print and the width of its tile in px */
const PRINTS = {
  flights: 620, barcode: 400, streets: 480, sunpath: 460, passes: 420, banknote: 520, ticks: 470, knit: 400,
  awning: 380, film: 430, isobars: 620, switches: 400, hills: 620, airmail: 340, detour: 560,
};
export interface Place {
  ground: string;
  /** the same place after dark */
  night: string;
  ink: string;
  print?: keyof typeof PRINTS;
}
const dark = (ground: string, night: string, print: Place["print"]): Place => ({ ground, night, ink: "#ffffff", print });
const light = (ground: string, night: string, print?: Place["print"]): Place => ({ ground, night, ink: INK, print });

export const BELT = light("#ffc629", "#2b2766");
/** pages outside a trip */
export const PAGE = {
  signIn: light("#ffc629", "#2b2766", "flights"),
  settings: light("#b9a5ff", "#35296e", "switches"),
  explore: light("#7cc8ff", "#153f63", "hills"),
  journal: light("#ffd23f", "#4b2350", "film"),
  invite: light("#ff9cc2", "#5a1f45", "airmail"),
  lost: light("#ff9a4d", "#5c2a24", "detour"),
} satisfies Record<string, Place>;
export const SECTION: Record<PlannerTab, Place> = {
  overview: light("#ff9a4d", "#5c2a24", "barcode"),
  itinerary: dark("#5a43cf", "#2e2473", "streets"),
  today: dark("#1a6fc0", "#123a66", "sunpath"),
  log: dark("#b8243a", "#571829", "passes"),
  budget: dark("#0c7a58", "#0b4033", "banknote"),
  checklists: light("#b9a5ff", "#35296e", "ticks"),
  packing: light("#ff9cc2", "#5a1f45", "knit"),
  shopping: dark("#0b7a6a", "#0a3d3b", "awning"),
  journal: light("#ffd23f", "#4b2350", "film"),
  conditions: light("#7cc8ff", "#153f63", "isobars"),
};

/** A trip's suitcase colour, the same everywhere it appears. */
const CASES = ["#d92a3a", "#0f9d76", "#1f7fd6", "#ff6a3c", "#7a4be0", "#ef2f86", "#14a3b8", "#3a3f6b"];
export function caseColour(tripId: string): string {
  let h = 7;
  for (const c of tripId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CASES[h % CASES.length];
}
/** The ground an open case lies on: its own colour, much paler. */
export const caseGround = (tripId: string): Place => light(mix(caseColour(tripId), "#ffffff", 0.56), mix(caseColour(tripId), "#0b0e1f", 0.66), "flights");

/** Sets a place's ground on an element; use with the classes `ground` or `tinted`, and `printed` for its print (globals.css). */
export const groundStyle = (p: Place) =>
  ({
    "--ground": p.ground,
    "--ground-night": p.night,
    "--ground-ink": p.ink,
    "--print-day": p.ink === INK ? "rgb(255 255 255 / 0.27)" : "rgb(11 14 31 / 0.17)",
    ...(p.print && { "--print": `url(/patterns/${p.print}.svg)`, "--print-size": `${PRINTS[p.print]}px` }),
  }) as CSSProperties;
