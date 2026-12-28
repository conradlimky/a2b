"use client";
/** The graph's still picture (D66): sky / temperature / road, the stops band and the time axis. */
import { useTranslations } from "next-intl";
import { clamp, GRAPH_FROM, GRAPH_TO, tempExtremes, type DayModel, type GraphMode } from "@/domain/day-graph";
import { rushCount } from "@/domain/traffic";
import { clock } from "@/lib/display";
import { fmtDeg } from "@/lib/format";
import { skyColour, tempColour } from "@/lib/sky";
import { altitudeAt, goldenEvening } from "@/lib/sun";
import { textOn } from "@/lib/colour";

export interface Geo {
  W: number;
  H: number;
  ph: number;
  stH: number;
  big: boolean;
  X: (m: number) => number;
}

export const geometry = (W: number, big: boolean): Geo => {
  const H = big ? 300 : 96;
  const axH = big ? 20 : 14;
  const stH = big ? 16 : 13;
  return { W, H, ph: H - axH - stH, stH, big, X: (m) => ((m - GRAPH_FROM) / (GRAPH_TO - GRAPH_FROM)) * W };
};

/** "9:00", "24:00" at the end; just "9 am" on a 12-hour clock, which has less room. */
const fmtTick = (m: number) => (m >= 1440 ? clock(m).replace("00:00", "24:00") : clock(m)).replace(":00\u00a0", "\u00a0");

function ridge(W: number, base: number, seed: number) {
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let d = `M0 ${base}`;
  for (let x = 0; x <= W; x += 14) d += ` L${x} ${(base - 6 - r() * 8 - 5 * Math.sin(x / 53)).toFixed(1)}`;
  return `${d} L${W} ${base} Z`;
}

function SkyGradient({ id, M }: { id: string; M: DayModel }) {
  const stops = [];
  for (let m = GRAPH_FROM; m <= GRAPH_TO; m += 15)
    stops.push(<stop key={m} offset={`${(((m - GRAPH_FROM) / (GRAPH_TO - GRAPH_FROM)) * 100).toFixed(1)}%`} stopColor={skyColour(altitudeAt(M.sun!, m))} />);
  return <linearGradient id={id}>{stops}</linearGradient>;
}

function Weather({ M, g, gid, seed }: { M: DayModel; g: Geo; gid: string; seed: number }) {
  const t = useTranslations("graph");
  const { W, ph, X, big } = g;
  if (!M.sun) return <rect width={W} height={ph} fill="var(--sunk)" />;
  const sun = M.sun;
  const top = altitudeAt(sun, sun.noon);
  // a winter sun fits the fixed scale (up to 36°); a higher one squeezes the part above the horizon
  const Y = (a: number) => clamp(ph - ((24 + (a > 0 ? (a * 36) / Math.max(36, top * 1.2) : a)) / 60) * ph, 2, ph - 2);
  const pts = [];
  for (let m = GRAPH_FROM; m <= GRAPH_TO; m += 5) pts.push(`${X(m).toFixed(1)},${Y(altitudeAt(sun, m)).toFixed(1)}`);
  const hy = Y(0);
  const [gold, glowEnd] = goldenEvening(sun);
  const half = (m: number, up: boolean) => {
    const x = X(m);
    const r = big ? 13 : 7;
    return (
      <g key={up ? "rise" : "set"} data-sun-edge={up ? "rise" : "set"}>
        <path d={`M${x - r} ${hy} A${r} ${r} 0 0 1 ${x + r} ${hy}Z`} fill="var(--win)" stroke="#fff" strokeWidth={1.5} />
        <text x={clamp(x, 22, W - 22)} y={Math.min(ph - 3, hy + (big ? 20 : 13))} textAnchor="middle" fill="#fff" fontWeight={700} fontSize={big ? 13 : 10.5} paintOrder="stroke" stroke="#0008" strokeWidth={2.5}>
          {up ? "↑" : "↓"} {clock(m)}
        </text>
      </g>
    );
  };
  return (
    <>
      <defs>
        <SkyGradient id={gid} M={M} />
        <linearGradient id={`${gid}v`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".25" />
          <stop offset=".65" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={ph} fill={`url(#${gid})`} />
      <rect width={W} height={ph} fill={`url(#${gid}v)`} />
      {gold != null && glowEnd != null && (
        <rect data-golden x={X(gold)} width={Math.max(0, X(glowEnd) - X(gold))} height={ph} fill="var(--win)" opacity={0.22}>
          <title>{t("golden", { from: clock(gold), to: clock(glowEnd) })}</title>
        </rect>
      )}
      <line x1={0} x2={W} y1={hy} y2={hy} stroke="#fff" strokeOpacity={0.5} strokeDasharray="2 5" />
      <polyline points={pts.join(" ")} fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth={big ? 2.6 : 1.6} />
      <path d={ridge(W, ph, seed)} fill="var(--ridge2)" opacity={0.7} />
      <path d={ridge(W, ph, seed + 3)} fill="var(--cap)" opacity={0.35} transform={`translate(0 ${big ? 6 : 3})`} />
      <circle cx={X(sun.noon)} cy={Y(top)} r={big ? 12 : 6} fill="#fff6d8" stroke="var(--win)" strokeWidth={big ? 4 : 2} />
      {big && (
        <text x={X(sun.noon)} y={Y(top) + 30} textAnchor="middle" fill="#1d2050" fontWeight={700}>
          {Math.round(top)}°
        </text>
      )}
      {half(sun.rise, true)}
      {half(sun.set, false)}
    </>
  );
}

function Temperature({ M, g, gid }: { M: DayModel; g: Geo; gid: string }) {
  const t = useTranslations("graph");
  const { W, ph, X, big } = g;
  const x = tempExtremes(M);
  if (!x) return (
    <>
      <rect width={W} height={ph} fill="var(--sunk)" />
      <text x={W / 2} y={ph / 2 + 5} textAnchor="middle" fill="var(--mute)">{t("read.noTemp")}</text>
    </>
  );
  const T = (m: number) => M.temp(m)!;
  const lo = Math.floor(Math.min(T(x.min), -1) - 2);
  const hi = Math.ceil(Math.max(T(x.max), 1) + 2);
  const Y = (v: number) => 4 + ((hi - v) / (hi - lo)) * (ph - 8);
  let area = `M0 ${ph}`;
  let line = "";
  for (let m = GRAPH_FROM; m <= GRAPH_TO; m += 10) {
    area += ` L${X(m).toFixed(1)} ${Y(T(m)).toFixed(1)}`;
    line += `${X(m).toFixed(1)},${Y(T(m)).toFixed(1)} `;
  }
  area += ` L${W} ${ph} Z`;
  const pin = (m: number, above: boolean, key: string) => (
    <g key={key} data-temp-pin={key}>
      <circle cx={X(m)} cy={Y(T(m))} r={big ? 5 : 3.5} fill="var(--surface)" stroke="var(--ink)" strokeWidth={2} />
      <text x={clamp(X(m), 26, W - 26)} y={clamp(Y(T(m)) + (above ? -9 : big ? 20 : 14), 11, ph - 2)} textAnchor="middle" fill="var(--ink)" fontWeight={700} fontSize={big ? 13 : 11}>
        {big ? t("pinAt", { t: fmtDeg(T(m)), at: clock(m) }) : fmtDeg(T(m))}
      </text>
    </g>
  );
  return (
    <>
      <defs>
        <linearGradient id={`${gid}t`} x1="0" y1="0" x2="0" y2="1">
          {Array.from({ length: 11 }, (_, k) => (
            <stop key={k} offset={`${k * 10}%`} stopColor={tempColour(hi - ((hi - lo) * k) / 10)} />
          ))}
        </linearGradient>
      </defs>
      <rect width={W} height={ph} fill="var(--sunk)" />
      {M.sun && <rect width={Math.max(0, X(M.sun.rise))} height={ph} fill="var(--night)" opacity={0.1} />}
      {M.sun && <rect x={X(M.sun.set)} width={Math.max(0, W - X(M.sun.set))} height={ph} fill="var(--night)" opacity={0.1} />}
      <path d={area} fill={`url(#${gid}t)`} opacity={0.9} />
      <polyline points={line} fill="none" stroke="var(--ink)" strokeWidth={big ? 2.4 : 1.6} />
      {lo < 0 && hi > 0 && (
        <g data-zero>
          <line x1={0} x2={W} y1={Y(0)} y2={Y(0)} stroke="var(--chart-temp)" strokeWidth={1.5} strokeDasharray="4 4" />
          <text x={4} y={Y(0) - 4} fill="var(--chart-temp)" fontSize={big ? 12 : 10} fontWeight={700}>0°</text>
        </g>
      )}
      {pin(x.max, true, "max")}
      {pin(x.min, false, "min")}
    </>
  );
}

function Traffic({ M, g, gid }: { M: DayModel; g: Geo; gid: string }) {
  const t = useTranslations("graph");
  const { W, ph, X, big } = g;
  const rt = ph * 0.34;
  const rb = ph * 0.92;
  const rh = rb - rt;
  const N = M.city?.rush.length ?? 1;
  const row0 = Math.max(12, rt - (big ? 8 : 5));
  const row1 = Math.max(9, row0 - (big ? 17 : 11));
  const charW = big ? 7.2 : 5.9;
  const placed: [number, number][] = [];
  // labels on the first row unless they would overlap one already there
  const lab = (x: number, text: string, key: string, kind: string) => {
    const half = (text.length * charW) / 2 + 4;
    const cx = clamp(x, half, W - half);
    const clash = placed.some(([a, b]) => cx - half < b && cx + half > a);
    if (!clash) placed.push([cx - half, cx + half]);
    return (
      <text key={key} data-label={kind} x={cx} y={clash ? row1 : row0} textAnchor="middle" fill="#fff" fontWeight={700} fontSize={big ? 13 : 10.5} paintOrder="stroke" stroke="#000a" strokeWidth={2.5}>
        {text}
      </text>
    );
  };
  const bank = (y0: number, dir: 1 | -1, step: number, amp: number, f: number) => {
    let d = `M0 ${y0}`;
    for (let x = 0; x <= W; x += step) d += ` L${x} ${(y0 + dir * (3 + amp * Math.abs(Math.sin(x * f + gid.length)))).toFixed(1)}`;
    return `${d} L${W} ${y0}Z`;
  };
  const tint = [];
  // lighter where fewer sources agree, darker where most do
  if (M.city && !M.quiet)
    for (let m = GRAPH_FROM; m < GRAPH_TO; m += 15) {
      const c = rushCount(M.city, m + 7);
      if (c) tint.push(<rect key={m} x={X(m)} y={rt} width={X(m + 15) - X(m) + 0.6} height={rh} fill="var(--rush)" opacity={(0.08 + (0.16 * c) / N).toFixed(2)} />);
    }
  const labels = [];
  if (!M.city) labels.push(lab(W / 2, t("away"), "away", "away"));
  else if (M.quiet) {
    const near = M.events.some((e) => Math.abs(X((Math.max(e.from, GRAPH_FROM) + Math.min(e.to, GRAPH_TO)) / 2) - W / 2) < W * 0.3);
    labels.push(lab(near ? W * 0.75 : W / 2, M.quiet.why === "holiday" ? t("noRushHoliday", { name: M.quiet.holiday ?? "" }) : t("noRushWeekend"), "quiet", "no-rush"));
  } else M.rush.forEach(([a, b]) => labels.push(lab(X((a + b) / 2), t("rushLabel", { from: clock(a), to: clock(b) }), `r${a}`, "rush")));
  const events = M.events.map((e) => {
    const a = Math.max(e.from, GRAPH_FROM);
    const b = Math.min(e.to, GRAPH_TO);
    const text = big || b - a >= 150 ? t("eventLabel", { label: e.short, from: clock(e.from), to: clock(e.to) }) : e.short;
    return { e, a, b, text };
  });
  const eventBands = events.map(({ e, a, b, text }) => (
    <g key={e.title} data-band="event">
      <rect x={X(a)} y={rt} width={X(b) - X(a)} height={rh} fill="var(--event-fill)" opacity={0.34} />
      {lab(X((a + b) / 2), text, "l", "event")}
    </g>
  ));
  const mid = rt + rh / 2;
  return (
    <>
      {M.sun ? (
        <>
          <defs><SkyGradient id={`${gid}s`} M={M} /></defs>
          <rect width={W} height={rt} fill={`url(#${gid}s)`} />
        </>
      ) : (
        <rect width={W} height={rt} fill="var(--sunk)" />
      )}
      <rect y={rt} width={W} height={rh} fill="var(--block)" />
      <rect y={rb} width={W} height={ph - rb} fill="var(--sunk)" />
      <g data-band="rush">{tint}</g>
      <line x1={0} x2={W} y1={mid - 1.5} y2={mid - 1.5} stroke="var(--win)" strokeWidth={1.5} />
      <line x1={0} x2={W} y1={mid + 1.5} y2={mid + 1.5} stroke="var(--win)" strokeWidth={1.5} />
      {[rt + rh / 4, rt + (rh * 3) / 4].map((y) => (
        <line key={y} x1={0} x2={W} y1={y} y2={y} stroke="#fff" strokeOpacity={0.55} strokeWidth={1.4} strokeDasharray={big ? "14 12" : "8 8"} />
      ))}
      <path d={bank(rt + 2, -1, 10, 2.5, 0.37)} fill="var(--cap)" stroke="var(--capshade)" strokeWidth={0.8} />
      <path d={bank(rb - 1, 1, 12, 2, 0.29)} fill="var(--cap)" stroke="var(--capshade)" strokeWidth={0.8} />
      {labels}
      {eventBands}
      {M.city && (!M.quiet || M.events.length > 0) &&
        M.legs.filter((l) => l.depart >= GRAPH_FROM && l.depart <= GRAPH_TO).map((l) => {
          const x = X(l.depart);
          const hit = M.rush.some(([a, b]) => a <= l.depart && l.depart < b) || M.events.some((e) => e.from <= l.depart && l.depart < e.to);
          return <path key={`${l.depart}${l.fromName}`} data-depart={hit ? "busy" : "clear"} d={`M${x - 6} ${rb - 1} L${x + 6} ${rb - 1} L${x} ${rb - 11}Z`} fill={hit ? "var(--rush)" : "#fff"} stroke="#0007" />;
        })}
    </>
  );
}

export function GraphSvg({ M, mode, g, gid, seed, colour }: { M: DayModel; mode: GraphMode; g: Geo; gid: string; seed: number; colour: string }) {
  const { W, H, ph, stH, X, big } = g;
  const ticks = [];
  for (let m = 360; m <= 1440; m += 180) ticks.push(m);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden className="block">
      {mode === "weather" ? <Weather M={M} g={g} gid={gid} seed={seed} /> : mode === "temp" ? <Temperature M={M} g={g} gid={gid} /> : <Traffic M={M} g={g} gid={gid} />}
      <rect y={ph} width={W} height={stH} fill="var(--surface)" />
      <g data-stops-band>
        {M.stops.map((s) => {
          const x = X(clamp(s.start, GRAPH_FROM, GRAPH_TO));
          const x2 = X(clamp(s.end, GRAPH_FROM, GRAPH_TO));
          if (x2 <= x) return null;
          return (
            <g key={s.id} data-stop={s.label}>
              <rect x={x} y={ph + 2} width={Math.max(3, x2 - x - 1)} height={stH - 4} rx={3} fill={colour} stroke="#0005" />
              {x2 - x > (big ? 16 : 12) && (
                <text x={x + 3} y={ph + stH - (big ? 4 : 3.5)} fill={textOn(colour)} fontSize={big ? 11 : 9} fontWeight={700}>{s.label}</text>
              )}
            </g>
          );
        })}
      </g>
      {ticks.map((m) => (
        <text key={m} x={clamp(X(m), 16, W - 16)} y={H - 4} textAnchor="middle" fill="var(--mute)" fontSize={big ? 12 : 10.5}>
          {fmtTick(m)}
        </text>
      ))}
    </svg>
  );
}
