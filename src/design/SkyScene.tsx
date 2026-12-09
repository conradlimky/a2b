import { memo } from "react";
import { seededRandom } from "./seeded";

/**
 * Hero picture: a Seoul winter dusk over a snowy granite ridge and numbered apartment blocks,
 * coloured entirely by the sky variables (--s1…--s6, --ridge*, --block*), so the sun slider
 * repaints it. Deterministic per seed. `plain` drops the apartment blocks.
 */
const W = 1200;
const H = 420;
const STOPS: [string, string][] = [["0", "--s1"], [".36", "--s2"], [".58", "--s3"], [".74", "--s4"], [".86", "--s5"], ["1", "--s6"]];

function ridge(r: () => number, base: number, amp: number, step: number, jag: number, phase: number): [number, number][] {
  const p: [number, number][] = [];
  for (let x = -20; x <= W + 20; x += step) p.push([x, base - amp * (0.45 + 0.55 * Math.sin(x / 170 + phase) * Math.sin(x / 61)) - r() * jag]);
  return p;
}

function SkySceneImpl({ seed, plain = false }: { seed: string; plain?: boolean }) {
  const r = seededRandom(seed);
  const gid = `sky-${seed.replace(/[^a-z0-9]/gi, "").slice(0, 12)}`;
  const stars = Array.from({ length: 46 }, () => ({ cx: r() * W, cy: r() * 150, r: 0.6 + r() * 1.1, o: 0.25 + r() * 0.5 }));
  const far = ridge(r, 352, 40, 22, 12, seed.length);
  const peaks = far.flatMap((p, k) => {
    if (!k || k === far.length - 1 || !(p[1] < far[k - 1][1] && p[1] < far[k + 1][1] && p[1] < 326)) return [];
    const w = 8 + r() * 10;
    return [`M${p[0] - w} ${p[1] + w * 0.8} L${p[0]} ${p[1]} L${p[0] + w} ${p[1] + w * 0.75} L${p[0] + w * 0.4} ${p[1] + w * 0.55} L${p[0] - w * 0.3} ${p[1] + w * 0.7}Z`];
  });
  const near = ridge(r, 376, 16, 34, 6, seed.length);
  const path = (pts: [number, number][]) => `M-20 ${H} ${pts.map((p) => `L${p[0]} ${p[1].toFixed(1)}`).join(" ")} L${W + 20} ${H}Z`;
  const blocks: { x: number; top: number; w: number; h: number; num: number; wins: { x: number; y: number; o: number }[] }[] = [];
  if (!plain) {
    let num = 101 + Math.floor(r() * 4);
    for (let x = -10; x < W; ) {
      const bw = 54 + r() * 40;
      const bh = 44 + r() * 46;
      const gap = 10 + r() * 26;
      const top = H - bh;
      const cols = Math.max(2, Math.floor((bw - 10) / 11));
      const wins: { x: number; y: number; o: number }[] = [];
      for (let fy = top + 24; fy < H - 6; fy += 9)
        for (let c = 0; c < cols; c++) if (r() < 0.38) wins.push({ x: x + 6 + c * ((bw - 12) / cols), y: fy, o: 0.55 + r() * 0.45 });
      blocks.push({ x, top, w: bw, h: bh, num, wins });
      x += bw + gap;
      num++;
    }
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          {STOPS.map(([o, v]) => (
            <stop key={o} offset={o} style={{ stopColor: `var(${v})` }} />
          ))}
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${gid})`} />
      <g style={{ opacity: "var(--stars)" }}>
        {stars.map((s, k) => (
          <circle key={k} cx={s.cx.toFixed(0)} cy={s.cy.toFixed(0)} r={s.r.toFixed(1)} fill="#fff" opacity={s.o.toFixed(2)} />
        ))}
      </g>
      <circle cx={W * 0.79} cy={366} r={34} fill="var(--sunfill)" />
      <path d={path(far)} fill="var(--ridge1)" />
      {peaks.map((d, k) => (
        <path key={k} d={d} fill="#f4f2ff" opacity={0.92} />
      ))}
      <path d={path(near)} fill="var(--ridge2)" />
      {blocks.map((b) => (
        <g key={b.num}>
          <rect x={b.x.toFixed(0)} y={b.top.toFixed(0)} width={b.w.toFixed(0)} height={b.h.toFixed(0)} fill="var(--block)" />
          <rect x={(b.x - 2).toFixed(0)} y={(b.top - 4).toFixed(0)} width={(b.w + 4).toFixed(0)} height={5} rx={2.5} fill="#f4f2ff" />
          <text x={(b.x + b.w / 2).toFixed(0)} y={(b.top + 16).toFixed(0)} textAnchor="middle" fontSize={13} fontWeight={800} fill="var(--blocknum)">
            {b.num}
          </text>
          {b.wins.map((w, k) => (
            <rect key={k} x={w.x.toFixed(1)} y={w.y.toFixed(0)} width={5} height={4} fill="var(--win)" opacity={w.o.toFixed(2)} />
          ))}
        </g>
      ))}
    </svg>
  );
}

export const SkyScene = memo(SkySceneImpl);
