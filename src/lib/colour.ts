/** Day palette from the A2B prototype (Paul Tol vibrant + extras), cycled after 12 days. */
export const PALETTE = [
  "#EE7733",
  "#0077BB",
  "#EE3377",
  "#009988",
  "#AA3377",
  "#CCBB44",
  "#CC3311",
  "#33BBEE",
  "#228833",
  "#882255",
  "#E69F00",
  "#332288",
] as const;

export const LIST_GREY = "#8A94A3";

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
export const isHex = (s: string): boolean => HEX.test(s);

const rgb = (hex: string): [number, number, number] => {
  let c = hex.replace("#", "");
  if (c.length === 3) c = c.replace(/./g, (x) => x + x);
  return [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number];
};

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const contrastRatio = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

export const GLYPH_LIGHT = "#ffffff";
export const GLYPH_DARK = "#0b1220";

/** White or near-black text on a background, whichever contrasts more. */
export const textOn = (bg: string): string =>
  contrastRatio(bg, GLYPH_LIGHT) >= contrastRatio(bg, GLYPH_DARK) ? GLYPH_LIGHT : GLYPH_DARK;

export const paletteColour = (index: number): string => PALETTE[((index % 12) + 12) % 12];

/** The one place a day's colour is resolved. */
export const dayColour = (day: { colour: string | null; dayIndex: number }): string =>
  day.colour ?? paletteColour(day.dayIndex);

export const listColour = (list: { colour: string | null }): string => list.colour ?? LIST_GREY;

/** Linear blend of two hex colours. */
export function mix(a: string, b: string, f: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return "#" + x.map((q, i) => Math.round(q + (y[i] - q) * f).toString(16).padStart(2, "0")).join("");
}

/** Piecewise-linear colour ramp over [value, hex] stops. */
export function ramp(stops: ReadonlyArray<readonly [number, string]>, v: number): string {
  if (v <= stops[0][0]) return stops[0][1];
  for (let k = 1; k < stops.length; k++) {
    const [b, cb] = stops[k];
    if (v <= b) {
      const [a, ca] = stops[k - 1];
      return mix(ca, cb, (v - a) / (b - a));
    }
  }
  return stops[stops.length - 1][1];
}
