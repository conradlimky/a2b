/**
 * A day drawn without map tiles (M19, D94): stops fitted into a box with an equirectangular
 * projection (longitude scaled by cos(latitude)), plus a round-number scale bar. Used by the PDF
 * export's day maps and the journal's route sketch. Pure.
 */
import { haversineKm } from "./geo";

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface Box {
  w: number;
  h: number;
  pad: number;
}

/** A projection that fits every point inside the box, keeping distances true in both directions. */
export function fitPoints(points: LatLngPoint[], { w, h, pad }: Box): (p: LatLngPoint) => { x: number; y: number } {
  if (!points.length) return () => ({ x: w / 2, y: h / 2 });
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const [lat0, lat1, lng0, lng1] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const k = Math.cos(((lat0 + lat1) / 2) * (Math.PI / 180));
  const spanX = Math.max((lng1 - lng0) * k, 1e-4);
  const spanY = Math.max(lat1 - lat0, 1e-4);
  const s = Math.min((w - 2 * pad) / spanX, (h - 2 * pad) / spanY);
  const cx = (lng0 + lng1) / 2;
  const cy = (lat0 + lat1) / 2;
  return (p) => ({ x: w / 2 + (p.lng - cx) * k * s, y: h / 2 - (p.lat - cy) * s });
}

const NICE = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

/**
 * The longest round distance whose bar fits in `maxPx`, and its length in px, for points drawn
 * with `fitPoints` in the same box. Null when there is nothing to measure (fewer than two places).
 */
export function scaleBar(points: LatLngPoint[], box: Box, maxPx: number): { km: number; px: number } | null {
  if (points.length < 2) return null;
  const at = fitPoints(points, box);
  const lat = (Math.min(...points.map((p) => p.lat)) + Math.max(...points.map((p) => p.lat))) / 2;
  const a = { lat, lng: points[0].lng };
  const b = { lat, lng: points[0].lng + 0.01 };
  const pxPerKm = Math.abs(at(b).x - at(a).x) / haversineKm(a, b);
  if (!Number.isFinite(pxPerKm) || pxPerKm <= 0) return null;
  const km = [...NICE].reverse().find((d) => d * pxPerKm <= maxPx);
  return km ? { km, px: km * pxPerKm } : null;
}

export interface Pin {
  x: number;
  y: number;
  labels: string[];
}

/** Pins closer than `minPx` share one marker ("2, 3"), placed at the first of them. */
export function pinGroups(points: { x: number; y: number; label: string }[], minPx: number): Pin[] {
  const out: Pin[] = [];
  for (const p of points) {
    const near = out.find((g) => Math.hypot(g.x - p.x, g.y - p.y) < minPx);
    if (near) {
      if (!near.labels.includes(p.label)) near.labels.push(p.label);
    } else out.push({ x: p.x, y: p.y, labels: [p.label] });
  }
  return out;
}

/** "500 m" / "2 km" */
export const fmtKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`);
