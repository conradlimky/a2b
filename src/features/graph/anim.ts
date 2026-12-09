/**
 * The graph's one canvas (D66): drifting snow or falling rain in Weather, cars in rush windows
 * and crowd events and tumbleweeds outside them in Traffic. One shared rAF loop animates only
 * graphs on screen, pauses while the tab is hidden, and draws a single still frame when the
 * user prefers reduced motion.
 */
import { flakeDensity, GRAPH_FROM, GRAPH_TO, seeded, type DayModel } from "@/domain/day-graph";

interface Flake { x: number; y: number; snow: boolean; r: number; v: number; ph: number }
interface Car { x0: number; x1: number; x: number; y: number; dir: 1 | -1; v: number; c: string; w: number; h: number }
interface Weed { x0: number; x1: number; x: number; y: number; r: number; v: number; a: number; b: number; seed: number }
export type Scene =
  | { kind: "snow"; W: number; ph: number; flakes: Flake[] }
  | { kind: "road"; W: number; ph: number; cars: Car[]; weeds: Weed[] }
  | { kind: "none"; W: number; ph: number };

// car body colours (Tol's bright scheme): a picture, not data
const CAR = ["#ee7733", "#33bbee", "#ee3377", "#ffffff", "#ccbb44", "#009988", "#aa3377", "#e9ecf7"];

export function snowScene(M: DayModel, W: number, ph: number, big: boolean, seed: number): Scene {
  const rnd = seeded(seed);
  const flakes: Flake[] = [];
  for (let x = 0; x < W; x += 4) {
    const m = GRAPH_FROM + (x / W) * (GRAPH_TO - GRAPH_FROM);
    const mm = M.precip(m);
    if (rnd() >= flakeDensity(mm) * (big ? 0.9 : 0.55)) continue;
    const size = mm < 0.25 ? 0.9 : mm < 1 ? 1.3 : mm < 3 ? 1.8 : 2.4;
    const speed = mm < 1 ? 12 : mm < 3 ? 22 : 34;
    flakes.push({ x, y: rnd() * ph, snow: M.snowing(m), r: size * (big ? 1.3 : 1) * (0.7 + rnd() * 0.6), v: speed * (0.7 + rnd() * 0.6) * (big ? 1 : 0.7), ph: rnd() * 6.28 });
  }
  return { kind: "snow", W, ph, flakes };
}

export function roadScene(M: DayModel, W: number, ph: number, big: boolean, seed: number, X: (m: number) => number): Scene {
  const rnd = seeded(seed);
  const rt = ph * 0.34;
  const rh = ph * 0.92 - rt;
  const lanes = [0.125, 0.375, 0.625, 0.875].map((f) => rt + rh * f);
  const sc = big ? 1 : 0.62;
  const cars: Car[] = [];
  const add = (w: [number, number], n: number, v: number) => {
    const x0 = X(w[0]);
    const x1 = X(w[1]);
    for (let k = 0; k < n; k++) {
      const ln = k % 4;
      cars.push({ x0, x1, x: x0 + rnd() * (x1 - x0), y: lanes[ln], dir: ln < 2 ? -1 : 1, v: v * (0.6 + rnd() * 0.6), c: CAR[k % CAR.length], w: 18 * sc, h: 8 * sc });
    }
  };
  const ev = M.events.map((e) => [Math.max(e.from, GRAPH_FROM), Math.min(e.to, GRAPH_TO)] as [number, number]).filter((w) => w[1] > w[0]);
  // crowd events: a slow jam; rush: a fast, dense stream
  for (const w of ev) add(w, Math.max(6, Math.round((X(w[1]) - X(w[0])) / (big ? 5 : 7))), big ? 28 : 18);
  for (const w of M.rush) add(w, Math.max(4, Math.round((X(w[1]) - X(w[0])) / (big ? 7 : 10))), big ? 190 : 110);
  const busy = [...M.rush, ...ev].sort((a, b) => a[0] - b[0]);
  const quiet: [number, number][] = [];
  let qs = 0;
  for (const w of busy) {
    if (X(w[0]) - qs > 50) quiet.push([qs, X(w[0])]);
    qs = Math.max(qs, X(w[1]));
  }
  if (W - qs > 50) quiet.push([qs, W]);
  const weeds: Weed[] = [];
  quiet.forEach(([x0, x1], k) => {
    const n = x1 - x0 > W * 0.5 ? 2 : 1;
    for (let j = 0; j < n; j++)
      weeds.push({ x0, x1, x: x0 + rnd() * (x1 - x0), y: lanes[(k + j) % 2 ? 1 : 2], r: (big ? 8 : 5) * (0.8 + rnd() * 0.4), v: (big ? 38 : 26) * (0.8 + rnd() * 0.5), a: rnd() * 6, b: rnd() * 6, seed: rnd() });
  });
  return { kind: "road", W, ph, cars, weeds };
}

export function paint(ctx: CanvasRenderingContext2D, s: Scene, dt: number) {
  ctx.clearRect(0, 0, s.W, s.ph);
  if (s.kind === "snow") {
    for (const f of s.flakes) {
      if (dt) {
        f.y += f.v * dt * (f.snow ? 1 : 3.2);
        f.ph += dt * 1.6;
        if (f.y > s.ph + 4) f.y = -4;
      }
      const x = f.x + (f.snow ? Math.sin(f.ph) * 3 : 0);
      if (f.snow) {
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, 6.283);
        ctx.fill();
      } else {
        ctx.strokeStyle = "rgba(220,235,255,.8)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, f.y);
        ctx.lineTo(x - 1.5, f.y + 6 + f.r * 2);
        ctx.stroke();
      }
    }
  } else if (s.kind === "road") {
    for (const t of s.weeds) {
      if (dt) {
        t.x += t.v * dt;
        t.a += (dt * t.v) / t.r;
        t.b += dt * 5;
        if (t.x > t.x1 + t.r) t.x = t.x0 - t.r;
      }
      const y = t.y - Math.abs(Math.sin(t.b)) * t.r * 0.9;
      ctx.save();
      ctx.beginPath();
      ctx.rect(t.x0, 0, t.x1 - t.x0, s.ph);
      ctx.clip();
      ctx.fillStyle = "rgba(0,0,0,.18)";
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + t.r * 0.7, t.r * 0.9, t.r * 0.25, 0, 0, 6.283);
      ctx.fill();
      ctx.translate(t.x, y);
      ctx.rotate(t.a);
      ctx.strokeStyle = "#b07a43";
      ctx.lineWidth = 1.1;
      for (let k = 0; k < 7; k++) {
        const rr = t.r * (0.55 + ((k * 0.37 + t.seed) % 1) * 0.45);
        ctx.beginPath();
        ctx.ellipse(0, 0, rr, rr * 0.75, k * 0.9, k * 0.7, k * 0.7 + 4.2);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const c of s.cars) {
      if (dt) {
        c.x += c.v * c.dir * dt;
        if (c.dir > 0 && c.x > c.x1) c.x = c.x0 - c.w;
        if (c.dir < 0 && c.x < c.x0 - c.w) c.x = c.x1;
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(c.x0, 0, c.x1 - c.x0, s.ph);
      ctx.clip();
      const y = c.y - c.h / 2;
      ctx.fillStyle = c.c;
      ctx.beginPath();
      ctx.roundRect(c.x, y, c.w, c.h, c.h * 0.35);
      ctx.fill();
      ctx.fillStyle = "rgba(20,22,58,.55)";
      ctx.fillRect(c.x + c.w * 0.3, y + 1, c.w * 0.35, c.h - 2);
      ctx.fillStyle = "#fff6c8";
      const hx = c.dir > 0 ? c.x + c.w - 1.5 : c.x + 0.5;
      ctx.fillRect(hx, y + 0.5, 1.5, 1.6);
      ctx.fillRect(hx, y + c.h - 2.1, 1.5, 1.6);
      ctx.fillStyle = "#ff2d4a";
      const tx = c.dir > 0 ? c.x : c.x + c.w - 1.5;
      ctx.fillRect(tx, y + 0.5, 1.5, 1.6);
      ctx.fillRect(tx, y + c.h - 2.1, 1.5, 1.6);
      ctx.restore();
    }
  }
}

interface Live { ctx: CanvasRenderingContext2D; scene: Scene; visible: boolean }
const live = new Set<Live>();
let last = 0;
let raf = 0;
const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function loop(ts: number) {
  const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
  last = ts;
  raf = 0;
  if (document.hidden || reduced()) return void (last = 0);
  let any = false;
  for (const l of live)
    if (l.visible) {
      paint(l.ctx, l.scene, dt);
      any = true;
    }
  if (any) raf = requestAnimationFrame(loop);
  else last = 0;
}

/** Keep the loop running while anything animates on screen. */
export function wake() {
  if (!raf && !reduced() && typeof document !== "undefined" && !document.hidden) raf = requestAnimationFrame(loop);
}
if (typeof document !== "undefined") document.addEventListener("visibilitychange", wake);

/** Draws the scene's first frame now and animates it while `visible`; returns the handle. */
export function mount(ctx: CanvasRenderingContext2D, scene: Scene): Live {
  const l: Live = { ctx, scene, visible: true };
  paint(ctx, scene, 0);
  if (scene.kind !== "none") live.add(l);
  wake();
  return l;
}

export const unmount = (l: Live) => live.delete(l);
export const setVisible = (l: Live, v: boolean) => {
  l.visible = v;
  if (v) wake();
};
