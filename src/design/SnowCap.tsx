import { seededRandom } from "./seeded";

/** Snow settled on the top edge of a card (deterministic per seed). */
export function snowCapPath(seed: string): { d: string; drip: number } {
  const r = seededRandom(seed);
  const pts: [number, number][] = [];
  for (let x = 0; x < 400; ) {
    const w = 14 + r() * 30;
    pts.push([x + w / 2, 11 - (3 + r() * 7)]);
    x += w;
  }
  let d = `M0 12 L0 ${(11 - pts[0][1]).toFixed(1)} `;
  pts.forEach(([cx, cy], k) => {
    const nx = k === pts.length - 1 ? 400 : (cx + pts[k + 1][0]) / 2;
    d += `Q${cx.toFixed(1)} ${cy.toFixed(1)} ${nx.toFixed(1)} ${(cy + (k % 2 ? 2 : 3)).toFixed(1)} `;
  });
  return { d: d + "L400 12 Z", drip: Math.round(r() * 340 + 30) };
}

export function SnowCap({ seed }: { seed: string }) {
  const { d, drip } = snowCapPath(seed);
  return (
    <div aria-hidden className="pointer-events-none absolute print:hidden -top-[11px] right-[-4px] left-[-4px] h-[18px]">
      <svg viewBox="0 0 400 16" preserveAspectRatio="none" className="block h-full w-full overflow-visible">
        <path d={d} transform="translate(0 2)" fill="var(--capshade)" />
        <path d={d} fill="var(--cap)" stroke="var(--capshade)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <path d={`M${drip} 11 q2 5 0 6 q-2 -1 0 -6z`} fill="var(--cap)" />
      </svg>
    </div>
  );
}

/** A soft drift along the bottom of a band, filled with the colour below it. */
export function Drift({ seed, fill = "var(--bg)" }: { seed: string; fill?: string }) {
  const r = seededRandom(seed);
  let d = "M0 24 L0 16 ";
  for (let x = 0; x < 1200; ) {
    const w = 60 + r() * 140;
    const h = 4 + r() * 12;
    const nx = Math.min(1200, x + w);
    d += `Q${(x + w / 2).toFixed(0)} ${(16 - h).toFixed(1)} ${nx.toFixed(0)} ${(14 + r() * 4).toFixed(1)} `;
    x = nx;
  }
  d += "L1200 24 Z";
  return (
    <div aria-hidden className="pointer-events-none absolute right-0 -bottom-px left-0 h-6">
      <svg viewBox="0 0 1200 24" preserveAspectRatio="none" className="block h-full w-full">
        <path d={d} fill={fill} stroke="var(--capshade)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
