/**
 * The sun in the A2B wordmark sets the theme (ported from the prototype).
 * Slider position p ∈ [0, 1] → sun altitude → every surface colour follows the real sky at
 * that altitude. Left = high sun (light), right = deep night (dark).
 */
import { mix, ramp } from "@/lib/colour";
import { skyColour } from "@/lib/sky";

export const SUN_STORAGE_KEY = "a2b.sun";
export const SUN_VARS_KEY = "a2b.sunvars";
export const P_LIGHT = 0.3;
export const P_DARK = 0.9;

const SUNMAP: [number, number][] = [[0, 32], [0.42, 14], [0.6, 5], [0.7, 0], [0.78, -4], [0.88, -10], [1, -18]];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function altitudeOfP(p: number): number {
  for (let k = 1; k < SUNMAP.length; k++) {
    const [p0, a0] = SUNMAP[k - 1];
    const [p1, a1] = SUNMAP[k];
    if (p <= p1) return a0 + ((a1 - a0) * (p - p0)) / (p1 - p0);
  }
  return -18;
}

export type SunPhase = "high" | "afternoon" | "golden" | "sunset" | "civil" | "blue" | "night";

/** The sky's phase at a sun altitude (a message key under `theme.phase`). */
export function sunPhase(a: number): SunPhase {
  if (a >= 20) return "high";
  if (a >= 8) return "afternoon";
  if (a >= 2) return "golden";
  if (a >= -1) return "sunset";
  if (a >= -6) return "civil";
  if (a >= -12) return "blue";
  return "night";
}

type Ramp = [number, string][];
/** zenith colours by altitude; the horizon uses the day-strip SKY ramp */
const ZEN: Ramp = [[-18, "#05071a"], [-12, "#0b0f33"], [-8, "#151a4e"], [-4, "#262a72"], [-1, "#383d92"], [2, "#4552a6"], [6, "#3f66bd"], [12, "#2f6bcd"], [32, "#2560c8"]];
const PAL: { light: Record<string, Ramp>; dark: Record<string, Ramp>; scene: Record<string, Ramp> } = {
  light: {
    bg: [[2, "#fff6f2"], [12, "#ffffff"], [32, "#fffcf3"]],
    surface: [[2, "#fffbf9"], [12, "#ffffff"], [32, "#ffffff"]],
    sunk: [[2, "#fbeee9"], [12, "#f2f4fb"], [32, "#f8f3e4"]],
    line: [[2, "#f1dcd6"], [12, "#e0e3f2"], [32, "#ece4cc"]],
    field: [[2, "#f9ece8"], [12, "#eef1fb"], [32, "#f6f1e2"]],
    ink: [[2, "#2a1630"], [12, "#14163a"], [32, "#1d1a10"]],
    mute: [[2, "#6e5266"], [12, "#585d80"], [32, "#625c48"]],
  },
  dark: {
    bg: [[-18, "#05071a"], [-8, "#0f1230"], [-2, "#1d1838"]],
    surface: [[-18, "#0c0f26"], [-8, "#161a3c"], [-2, "#262046"]],
    sunk: [[-18, "#080b20"], [-8, "#0f1330"], [-2, "#1b1636"]],
    line: [[-18, "#1b2046"], [-8, "#282d5c"], [-2, "#3b3266"]],
    field: [[-18, "#090c22"], [-8, "#10142e"], [-2, "#201a3e"]],
    ink: [[-18, "#e6e8fb"], [-8, "#eceefd"], [-2, "#f3eeff"]],
    mute: [[-18, "#979dc6"], [-8, "#a3a8cc"], [-2, "#bcb1da"]],
  },
  scene: {
    ridge1: [[-18, "#141640"], [-6, "#2c2366"], [0, "#6a4fb0"], [6, "#7a76b8"], [32, "#8193c4"]],
    ridge2: [[-18, "#0e1033"], [-6, "#1f1a52"], [0, "#43348a"], [6, "#545894"], [32, "#5d6ea3"]],
    block: [[-18, "#080a24"], [-6, "#181845"], [0, "#2a2266"], [32, "#38466f"]],
    blocknum: [[-18, "#2a2c66"], [0, "#6f5fc0"], [32, "#8b98c4"]],
    win: [[-6, "#ffd27a"], [2, "#ffe2a8"], [8, "#c9d6ee"], [32, "#d6e2f5"]],
    sunfill: [[-2, "#e8453c"], [0, "#ff6a3d"], [2, "#ffa04a"], [6, "#ffd27a"], [15, "#fff1c4"], [32, "#fffbe8"]],
  },
};

export interface SunTheme {
  vars: Record<string, string>;
  side: "light" | "dark";
  altitude: number;
  phase: string;
}

/** CSS variables for a sun altitude. */
export function sunTheme(a: number): SunTheme {
  const side = a > -1 ? "light" : "dark";
  const ca = side === "light" ? clamp(a, 2, 32) : clamp(a, -18, -2);
  const v: Record<string, string> = {};
  for (const [k, tab] of Object.entries(PAL[side])) v[`--${k}`] = ramp(tab, ca);
  for (const [k, tab] of Object.entries(PAL.scene)) v[`--${k}`] = ramp(tab, clamp(a, tab[0][0], tab[tab.length - 1][0]));
  const Z = ramp(ZEN, clamp(a, -18, 32));
  const H = (x: number) => skyColour(clamp(x, -90, 90));
  v["--s1"] = Z;
  v["--s2"] = mix(Z, H(a + 5), 0.28);
  v["--s3"] = mix(Z, H(a + 3), 0.6);
  v["--s4"] = H(a + 1.6);
  v["--s5"] = H(a + 0.6);
  v["--s6"] = H(a - 0.4);
  if (a > 8) {
    v["--s4"] = mix(Z, H(a), 0.75);
    v["--s5"] = mix(Z, H(a), 0.9);
    v["--s6"] = H(a);
  }
  v["--band"] = v["--s2"];
  v["--night"] = Z;
  v["--action"] = side === "light" ? "#d6336c" : "#ff7aa2";
  v["--action-ink"] = side === "light" ? "#ffffff" : "#1a0b16";
  // grounds (src/design/places.ts) deepen as the sun goes down
  v["--dusk"] = `${Math.round(side === "light" ? 18 * (1 - clamp((a + 1) / 9, 0, 1)) : 60 + 16 * clamp((-a - 1) / 17, 0, 1))}%`;
  v["--stars"] = clamp((-a - 1) / 9, 0, 1).toFixed(2);
  return { vars: v, side, altitude: a, phase: sunPhase(a) };
}

/** Knob position on the wordmark's arc (viewBox 0 0 300 112). */
export function knobPosition(p: number): { x: number; y: number } {
  const ph = Math.PI * (0.07 + 0.86 * p);
  return { x: 150 - 70 * Math.cos(ph), y: 104 - 70 * Math.sin(ph) };
}

/** Apply to <html>; persist both p and the computed variables so the next load paints correctly. */
export function applySunTheme(p: number, persist: boolean): SunTheme {
  const t = sunTheme(altitudeOfP(clamp(p, 0, 1)));
  const root = document.documentElement;
  for (const [k, val] of Object.entries(t.vars)) root.style.setProperty(k, val);
  root.dataset.theme = t.side;
  root.style.colorScheme = t.side;
  if (persist) {
    try {
      localStorage.setItem(SUN_STORAGE_KEY, p.toFixed(3));
      localStorage.setItem(SUN_VARS_KEY, JSON.stringify({ side: t.side, vars: t.vars }));
    } catch {
      /* storage unavailable: theme still applies for this visit */
    }
  }
  return t;
}

export function storedSunP(): number | null {
  try {
    const v = localStorage.getItem(SUN_STORAGE_KEY);
    return v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null;
  } catch {
    return null;
  }
}

/**
 * Inline <head> script: repaint with the stored sun before first paint (no flash). Falls back
 * to the system light/dark preference when nothing is stored.
 */
export const SUN_BOOT_SCRIPT = `(function(){try{var s=localStorage.getItem(${JSON.stringify(SUN_VARS_KEY)});var r=document.documentElement;if(s){var o=JSON.parse(s);for(var k in o.vars)r.style.setProperty(k,o.vars[k]);r.dataset.theme=o.side;r.style.colorScheme=o.side;}else{r.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}}catch(e){}})();`;
