/**
 * The mini city's ground plan (M23): every stop where it really is relative to the others, with far
 * day trips drawn closer and neighbours nudged apart so each keeps its own plot. Pure.
 */
import type { ItemKind } from "@/domain/types";
import { seeded } from "@/lib/seeded";
import type { Landmark } from "@/city-packs/types";
import { landmarkFor, modelFor, roomFor, type CityModel, type PlotModel } from "./models";

export interface CityStop {
  id: string;
  name: string;
  kind: ItemKind;
  lat: number;
  lng: number;
}
export interface Plot {
  /** the stops at this place, in trip order */
  stops: string[];
  name: string;
  model: PlotModel;
  /** the shared building to draw when a landmark's own file isn't there */
  plain: CityModel;
  x: number;
  z: number;
  /** turn, in radians */
  turn: number;
}
export interface Filler {
  model: "flatA" | "flatB" | "flatC" | "tree";
  x: number;
  z: number;
  turn: number;
  size: number;
}
export interface CityPlan {
  plots: Plot[];
  /** plot index of each stop */
  plotOf: Map<string, number>;
  /** pairs of plots joined by a street */
  streets: [number, number][];
  fillers: Filler[];
  /** half-width and half-depth of the board */
  half: { x: number; z: number };
}

const nameKey = (s: string) => s.toLowerCase().replace(/^(check in at|back at|leave|return to)\s+/, "").replace(/\(.*?\)/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const mid = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) * q)] ?? 0;

/** `marksAt` gives the landmarks of the city a stop is in, so a trip through several cities gets each one's own. */
export function cityPlan(stops: CityStop[], seed: string, marksAt: (stop: CityStop) => { id: string; landmarks: Landmark[] } | null = () => null): CityPlan {
  const rnd = seeded(seed);
  const lat0 = mid(stops.map((s) => s.lat), 0.5);
  const lng0 = mid(stops.map((s) => s.lng), 0.5);
  const kx = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  const plotOf = new Map<string, number>();
  const plots: (Plot & { mx: number; mz: number; room: number })[] = [];
  for (const s of stops) {
    const mx = (s.lng - lng0) * kx;
    const mz = -(s.lat - lat0) * 110_540;
    const key = nameKey(s.name);
    // the same place on several days is one building; so are entries on the same spot
    let i = plots.findIndex((p) => {
      const d = Math.hypot(p.mx - mx, p.mz - mz);
      return d < 12 || (d < 400 && nameKey(p.name) === key);
    });
    if (i < 0) {
      const plain = modelFor(s.name, s.kind);
      const city = marksAt(s);
      const mark = city && landmarkFor(s.name, s.kind, city.landmarks);
      const model: PlotModel = mark ? `${city.id}/${mark.part}` : plain;
      i = plots.push({ stops: [], name: s.name, model, plain, x: 0, z: 0, turn: (Math.floor(rnd() * 5) - 2) * 0.14, mx, mz, room: mark?.room ?? roomFor(plain) }) - 1;
    }
    plots[i].stops.push(s.id);
    plotOf.set(s.id, i);
  }
  if (!plots.length) {
    // nothing planned yet: a park
    const half = { x: 8, z: 6 };
    return { plots: [], plotOf, streets: [], fillers: fill([], [], half, rnd).filter((f) => f.model === "tree"), half };
  }

  // metres to city units: the inner city keeps its proportions, day trips come in on a log scale
  const reach = Math.max(300, mid(plots.map((p) => Math.hypot(p.mx, p.mz)), 0.72));
  const size = Math.max(4, Math.sqrt(plots.length) * 1.5);
  for (const p of plots) {
    const d = Math.hypot(p.mx, p.mz);
    const r = d <= reach ? d / reach : 1 + Math.log(d / reach) * 0.2;
    p.x = d ? (p.mx / d) * r * size : 0;
    p.z = d ? (p.mz / d) * r * size : 0;
  }
  for (let round = 0; round < 90; round++) {
    let moved = false;
    for (let a = 0; a < plots.length; a++)
      for (let b = a + 1; b < plots.length; b++) {
        const p = plots[a], q = plots[b];
        const need = p.room + q.room + 0.3;
        let dx = q.x - p.x, dz = q.z - p.z;
        if (Math.abs(dx) >= need || Math.abs(dz) >= need) continue;
        let d = Math.hypot(dx, dz);
        if (d >= need) continue;
        if (d < 1e-3) {
          const t = rnd() * 6.28;
          dx = Math.cos(t);
          dz = Math.sin(t);
          d = 1;
        }
        const push = (need - Math.hypot(q.x - p.x, q.z - p.z)) * 0.5;
        p.x -= (dx / d) * push;
        p.z -= (dz / d) * push;
        q.x += (dx / d) * push;
        q.z += (dz / d) * push;
        moved = true;
      }
    if (!moved) break;
  }
  // centre the board on what's there
  const xs = plots.map((p) => p.x), zs = plots.map((p) => p.z);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  for (const p of plots) {
    p.x -= cx;
    p.z -= cz;
  }
  const half = { x: Math.max(7, Math.max(...plots.map((p) => Math.abs(p.x))) + 2.6), z: Math.max(6, Math.max(...plots.map((p) => Math.abs(p.z))) + 2.6) };
  const streets = joinUp(plots);
  return {
    plots: plots.map(({ stops: s, name, model, plain, x, z, turn }) => ({ stops: s, name, model, plain, x, z, turn })),
    plotOf,
    streets,
    fillers: fill(plots, streets, half, rnd),
    half,
  };
}

/** The shortest set of streets that reaches every plot (Prim). */
function joinUp(p: { x: number; z: number }[]): [number, number][] {
  const out: [number, number][] = [];
  const near = p.map((q) => ({ d: Math.hypot(q.x - p[0].x, q.z - p[0].z), from: 0 }));
  const left = new Set(p.keys());
  left.delete(0);
  while (left.size) {
    let best = -1;
    for (const i of left) if (best < 0 || near[i].d < near[best].d) best = i;
    left.delete(best);
    out.push([near[best].from, best]);
    for (const i of left) {
      const d = Math.hypot(p[i].x - p[best].x, p[i].z - p[best].z);
      if (d < near[i].d) near[i] = { d, from: best };
    }
  }
  return out;
}

const offStreet = (x: number, z: number, a: { x: number; z: number }, b: { x: number; z: number }) => {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
};

/** Nameless flats and trees on the free ground: denser flats near the stops, trees further out. */
function fill(plots: { x: number; z: number; room: number }[], streets: [number, number][], half: { x: number; z: number }, rnd: () => number): Filler[] {
  const out: Filler[] = [];
  const tries = Math.min(1400, Math.round(half.x * half.z * 4));
  const most = Math.min(320, Math.round(half.x * half.z * 1.1));
  for (let i = 0; i < tries && out.length < most; i++) {
    const x = (rnd() * 2 - 1) * (half.x - 0.9), z = (rnd() * 2 - 1) * (half.z - 0.9);
    const gap = Math.min(...plots.map((p) => Math.hypot(p.x - x, p.z - z) - p.room));
    const flat = rnd() < (gap < 2.2 ? 0.55 : 0.12);
    if (gap < (flat ? 1 : 0.5)) continue;
    if (streets.some(([a, b]) => offStreet(x, z, plots[a], plots[b]) < (flat ? 1.15 : 0.75))) continue;
    if (out.some((f) => Math.hypot(f.x - x, f.z - z) < (flat || f.model !== "tree" ? 1.35 : 0.65))) continue;
    out.push({ model: flat ? (["flatA", "flatB", "flatC"] as const)[Math.floor(rnd() * 3)] : "tree", x, z, turn: flat ? Math.round(rnd() * 3) * (Math.PI / 2) : rnd() * 6, size: flat ? 0.85 + rnd() * 0.35 : 0.9 + rnd() * 0.7 });
  }
  return out;
}
