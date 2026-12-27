/**
 * Draws the print of every place in the app (src/design/places.ts) → public/patterns/*.svg.
 * Each is a seamless tile used as a mask, so only its shape matters: the colour comes from the ground.
 * Run: node scripts/gen-patterns.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = "public/patterns";
mkdirSync(OUT, { recursive: true });
let seed = 1;
const rnd = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const r = (a, b) => a + rnd() * (b - a);
const f = (n) => +n.toFixed(1);
const line = (pts, w, more = "") => `<path d="M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}" stroke-width="${f(w)}"${more}/>`;
/** a smooth line across the tile that meets itself at the other side */
const wave = (W, y, amps, step = 20) => {
  const at = (x) => y + amps.reduce((s, [n, a, p]) => s + a * Math.sin((2 * Math.PI * n * x) / W + p), 0);
  return Array.from({ length: W / step + 1 }, (_, i) => [i * step, at(i * step)]);
};
/** draws a thing again on the other side when it crosses the edge */
const wrap = (W, H, draw) => [-W, 0, W].flatMap((dx) => [-H, 0, H].map((dy) => `<g transform="translate(${dx} ${dy})">${draw}</g>`)).join("");

const P = {
  /** long flights between cities */
  flights() {
    const W = 900, H = 700;
    const city = [[90, 130], [360, 60], [640, 190], [210, 400], [520, 460], [800, 380], [380, 620], [760, 610]];
    const hop = [[0, 1], [1, 2], [0, 3], [3, 4], [2, 5], [4, 5], [3, 6], [4, 7], [1, 4]];
    const arcs = hop.map(([a, b], i) => {
      const [x1, y1] = city[a], [x2, y2] = city[b], d = Math.hypot(x2 - x1, y2 - y1);
      return `<path d="M${x1} ${y1}Q${f((x1 + x2) / 2 + r(-20, 20))} ${f(Math.min(y1, y2) - d * r(0.22, 0.36))} ${x2} ${y2}" stroke-width="5" ${i % 3 ? `stroke-dasharray="16 15"` : ""}/>`;
    });
    const dots = city.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 11 : 17}" fill="#000" stroke="none"/>${i % 3 ? "" : `<circle cx="${x}" cy="${y}" r="30" stroke-width="5"/>`}`);
    return [W, H, wrap(W, H, arcs.join("") + dots.join(""))];
  },
  /** the barcode of a baggage tag, bar after bar */
  barcode() {
    const W = 640, H = 420;
    let out = "";
    for (const [y, h] of [[0, 170], [210, 170]]) for (let x = r(0, 14); x < W - 14; ) {
      const w = [5, 5, 9, 14, 22][Math.floor(rnd() * 5)];
      out += `<rect x="${f(x)}" y="${y + 20}" width="${w}" height="${h}" fill="#000" stroke="none"/>`;
      x += w + [7, 7, 11, 18, 26][Math.floor(rnd() * 5)];
    }
    return [W, H, out];
  },
  /** a street plan: the blocks, with a river and one square */
  streets() {
    const W = 720, H = 720;
    const xs = [0, 88, 200, 262, 396, 470, 592, 720], ys = [0, 74, 190, 262, 392, 470, 610, 720];
    let out = "";
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
      const river = Math.abs(j - (4.2 - Math.sin((i / 7) * 2 * Math.PI) * 1.2)) < 0.5;
      if (river) continue;
      const [x, y, w, h] = [xs[i] + 7, ys[j] + 7, xs[i + 1] - xs[i] - 14, ys[j + 1] - ys[j] - 14];
      if (i === 3 && j === 1) out += `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${Math.min(w, h) / 2.4}" fill="#000" stroke="none"/>`;
      else if (rnd() < 0.3 && w > 70) {
        const k = w * r(0.35, 0.6);
        out += `<rect x="${x}" y="${y}" width="${f(k)}" height="${h}" rx="9" fill="#000" stroke="none"/><rect x="${f(x + k + 9)}" y="${y}" width="${f(w - k - 9)}" height="${h}" rx="9" fill="#000" stroke="none"/>`;
      } else out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="11" fill="#000" stroke="none"/>`;
    }
    return [W, H, out];
  },
  /** the sun crossing the sky: a disc for every other hour, over the horizon */
  sunpath() {
    const W = 760, H = 420;
    const day = (cx, cy) => {
      let s = `<path d="M${cx - 178} ${cy}H${cx + 178}" stroke-width="7"/><path d="M${cx - 120} ${cy + 20}H${cx + 60}M${cx + 90} ${cy + 20}H${cx + 130}" stroke-width="4"/>`;
      for (let h = 0; h < 7; h++) {
        const a = (Math.PI * (h + 0.5)) / 7, x = cx - 150 * Math.cos(a), y = cy - 14 - 128 * Math.sin(a);
        s += h === 3 ? `<circle cx="${f(x)}" cy="${f(y)}" r="27" fill="#000" stroke="none"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(23 - Math.abs(h - 3) * 2.5)}" stroke-width="5"/>`;
      }
      return s;
    };
    return [W, H, wrap(W, H, day(190, 180) + day(570, 390))];
  },
  /** boarding passes, laid like shingles */
  passes() {
    const W = 640, H = 440;
    const pass = (x, y, a) => {
      const w = 268, h = 124, n = 13, cut = 182;
      const bars = Array.from({ length: 9 }, (_, i) => `<path d="M${cut + 20 + i * 7} 24V${h - 24}" stroke-width="${[2.5, 4.5, 2.5, 5, 3][i % 5]}"/>`).join("");
      return `<g transform="translate(${x} ${y}) rotate(${a} ${w / 2} ${h / 2})"><path d="M14 0H${cut - n}A${n} ${n} 0 0 0 ${cut + n} 0H${w - 14}Q${w} 0 ${w} 14V${h - 14}Q${w} ${h} ${w - 14} ${h}H${cut + n}A${n} ${n} 0 0 0 ${cut - n} ${h}H14Q0 ${h} 0 ${h - 14}V14Q0 0 14 0Z" stroke-width="5"/><path d="M${cut} 20V${h - 18}" stroke-width="4" stroke-dasharray="7 9"/>${bars}<path d="M22 34H76M22 ${h - 28}H124M22 ${h - 48}H98" stroke-width="7"/><path d="M96 34H132" stroke-width="4" stroke-dasharray="6 7"/><circle cx="150" cy="34" r="6" fill="#000" stroke="none"/></g>`;
    };
    return [W, H, wrap(W, H, pass(26, 34, -7) + pass(346, 62, 5) + pass(-120, 254, 4) + pass(196, 270, -5))];
  },
  /** the fine waves printed on banknotes */
  banknote() {
    const W = 720, H = 480;
    let out = "";
    for (let i = 0; i < 24; i++) {
      const y = (i * H) / 24, p = (i / 24) * 2 * Math.PI;
      out += line(wave(W, y, [[2, 34, p], [3, 16, -2 * p], [5, 5, p]]), i % 4 ? 2.6 : 5);
    }
    return [W, H, wrap(W, H, out)];
  },
  /** a handwritten list, some of it done */
  ticks() {
    const W = 760, H = 560;
    let out = "";
    for (let j = 0; j < 7; j++) for (let i = 0; i < 2; i++) {
      const x = i * 380 + (j % 2 ? 130 : 20), y = j * 80 + 14, long = r(130, 235), done = rnd() < 0.55;
      const [a, b] = [r(-3, 3), r(-3, 3)];
      let s = `<path d="M${x} ${f(y + a)}L${f(x + 42 + b)} ${y}L${x + 43} ${f(y + 42 + a)}L${f(x + b)} ${y + 43}Z" stroke-width="5"/>`;
      if (done) s += `<path d="M${x + 9} ${y + 20}Q${x + 17} ${y + 25} ${x + 20} ${y + 34}Q${x + 34} ${y + 2} ${f(x + 56 + a)} ${y - 13}" stroke-width="10"/>`;
      s += line(Array.from({ length: Math.round(long / 9) }, (_, k) => [x + 72 + k * 9, y + 23 + (k % 2 ? r(3, 10) : -r(3, 10))]), 5);
      out += wrap(W, H, s);
    }
    return [W, H, out];
  },
  /** the stitches of a jumper, with a winter band */
  knit() {
    const c = 30, h = 26, cols = 24, rows = 22;
    let out = "";
    const flake = ["...#...", ".#.#.#.", "..###..", "#######", "..###..", ".#.#.#.", "...#..."];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const band = j >= 3 && j < 10 && flake[j - 3]?.[(i % 8)] === "#";
      const other = j >= 14 && j < 21 && flake[j - 14]?.[((i + 4) % 8)] === "#";
      const edge = (j === 1 || j === 12) && i % 2 === 0;
      const x = i * c, y = j * h, big = band || other || edge;
      const w = big ? 11.5 : 2.4;
      out += `<path d="M${x + 4} ${f(y + 2 + r(-0.8, 0.8))}L${x + 14} ${y + 21}M${x + 26} ${f(y + 2 + r(-0.8, 0.8))}L${x + 16} ${y + 21}" stroke-width="${w}"/>`;
    }
    return [cols * c, rows * h, out];
  },
  /** shop awnings, row over row */
  awning() {
    const s = 60, n = 10, h = 150;
    let out = "";
    for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) {
      const x = i * s, y = j * h;
      if ((i + j) % 2) out += `<path d="M${x} ${y}H${x + s}V${y + 92}A${s / 2} ${s / 2} 0 0 1 ${x} ${y + 92}Z" fill="#000" stroke="none"/>`;
      else out += `<path d="M${x + 3} ${y + 92}A${s / 2 - 3} ${s / 2 - 3} 0 0 0 ${x + s - 3} ${y + 92}" stroke-width="5"/>`;
    }
    return [n * s, 2 * h, out];
  },
  /** strips of film */
  film() {
    const W = 660, H = 380;
    const strip = (y, off) => {
      let s = `<path d="M0 ${y}H${W}M0 ${y + 150}H${W}" stroke-width="5"/>`;
      for (let x = 0; x < W; x += 33) for (const d of [13, 124]) s += `<rect x="${x + 9}" y="${y + d}" width="15" height="13" rx="3" fill="#000" stroke="none"/>`;
      const pic = [
        `<path d="M8 84L46 42L74 66L98 48L126 84Z" fill="#000" stroke="none"/><circle cx="104" cy="22" r="11" fill="#000" stroke="none"/>`,
        `<circle cx="66" cy="46" r="26" stroke-width="7"/>`,
        `<path d="M22 84V44L66 18L110 44V84Z" fill="#000" stroke="none"/>`,
        `<path d="M10 62Q36 44 66 62T124 62M10 78Q36 60 66 78T124 78" stroke-width="6"/>`,
      ];
      for (let i = 0; i < 5; i++) s += `<g transform="translate(${((i * 132 + off) % W)} ${y + 32})"><rect x="0" y="0" width="122" height="86" rx="6" stroke-width="4"/><g transform="scale(.9)">${pic[(i + (off ? 2 : 0)) % 4]}</g></g>`;
      return s;
    };
    return [W, H, wrap(W, H, strip(15, 0) + strip(205, 66))];
  },
  /** a weather map */
  isobars() {
    const N = 90, W = 900, H = 720, q = 10;
    const hill = [[210, 190, 150, 1], [650, 330, 190, 1.2], [330, 560, 130, -0.9], [840, 640, 120, 0.8], [520, 60, 110, -0.7]];
    const at = (x, y) => hill.reduce((s, [hx, hy, w, a]) => {
      for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) s += a * Math.exp(-((x - hx - dx) ** 2 + (y - hy - dy) ** 2) / (2 * w * w));
      return s;
    }, 0);
    const g = Array.from({ length: H / q + 1 }, (_, j) => Array.from({ length: N + 1 }, (_, i) => at((i * q) % W, (j * q) % H)));
    let out = "";
    [-0.62, -0.42, -0.22, -0.02, 0.18, 0.38, 0.58, 0.78, 0.98, 1.18].forEach((v, n) => {
      let d = "";
      for (let j = 0; j < H / q; j++) for (let i = 0; i < N; i++) {
        const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        const cut = [];
        for (let k = 0; k < 4; k++) {
          const [a, b] = [c[k], c[(k + 1) % 4]], [va, vb] = [g[a[1]][a[0]], g[b[1]][b[0]]];
          if (va > v !== vb > v) { const m = (v - va) / (vb - va); cut.push([(a[0] + (b[0] - a[0]) * m) * q, (a[1] + (b[1] - a[1]) * m) * q]); }
        }
        for (let k = 0; k + 1 < cut.length; k += 2) d += `M${f(cut[k][0])} ${f(cut[k][1])}L${f(cut[k + 1][0])} ${f(cut[k + 1][1])}`;
      }
      if (d) out += `<path d="${d}" stroke-width="${n % 3 ? 3.5 : 7}"/>`;
    });
    return [W, H, out];
  },
  /** switches, some on and some off */
  switches() {
    const W = 600, H = 420;
    let out = "";
    for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) {
      const x = i * 150 + (j % 2 ? 90 : 15), y = j * 84 + 16, on = rnd() < 0.5;
      const s = on
        ? `<path fill-rule="evenodd" d="M${x + 26} ${y}H${x + 94}A26 26 0 0 1 ${x + 94} ${y + 52}H${x + 26}A26 26 0 0 1 ${x + 26} ${y}ZM${x + 94} ${y + 9}A17 17 0 1 0 ${x + 94} ${y + 43}A17 17 0 1 0 ${x + 94} ${y + 9}Z" fill="#000" stroke="none"/>`
        : `<rect x="${x}" y="${y}" width="120" height="52" rx="26" stroke-width="5"/><circle cx="${x + 26}" cy="${y + 26}" r="15" fill="#000" stroke="none"/>`;
      out += s + (x + 120 > W ? `<g transform="translate(${-W} 0)">${s}</g>` : "");
    }
    return [W, H, out];
  },
  /** ridge behind ridge */
  hills() {
    const W = 840, H = 420;
    let out = "";
    for (let j = 0; j < 3; j++) {
      const y = j * 140, amps = [[1, 26, j * 2.1], [2, 20, j * 1.3 + 1], [3, 9, j]];
      for (const [d, w] of [[0, 9], [20, 4], [38, 4], [56, 4], [76, 2.5], [96, 2.5]]) out += line(wave(W, y + 60 + d, amps.map(([n, a, p]) => [n, a * (1 - d / 190), p])), w);
    }
    return [W, H, wrap(W, H, out)];
  },
  /** the edge of an airmail envelope */
  airmail() {
    const W = 480, H = 300;
    let out = "";
    for (let i = -1; i < 9; i++) out += `<path d="M${i * 60} 46L${i * 60 + 26} 0H${i * 60 + 56}L${i * 60 + 30} 46Z" fill="#000" stroke="none"/>`;
    for (const [x, y] of [[60, 100], [300, 100]]) out += `<rect x="${x}" y="${y}" width="130" height="86" rx="8" stroke-width="5"/><path d="M${x + 5} ${y + 8}L${x + 65} ${y + 52}L${x + 125} ${y + 8}" stroke-width="5"/>`;
    for (const y of [222, 240, 258]) out += line(wave(W, y, [[4, 6, y]], 10), 4);
    return [W, H, out];
  },
  /** someone who took the long way round */
  detour() {
    const W = 760, H = 560;
    const d = "M0 300C90 180 190 200 220 290S150 440 110 360S230 120 360 150S560 300 470 380S330 330 420 240S650 90 700 190S640 380 760 300";
    return [W, H, wrap(W, H, `<path d="${d}" stroke-width="10" stroke-dasharray="26 22"/><path d="M596 420l44 44m0-44l-44 44" stroke-width="13"/><circle cx="230" cy="70" r="20" stroke-width="10"/><path d="M60 500q60 -40 120 0t120 0" stroke-width="5"/>`)];
  },
};

for (const [name, make] of Object.entries(P)) {
  seed = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1;
  const [w, h, body] = make();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  writeFileSync(`${OUT}/${name}.svg`, svg);
  console.log(name, w, h, `${Math.round(svg.length / 1024)} KB`);
}
