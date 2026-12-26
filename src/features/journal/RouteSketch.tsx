"use client";
/** A small drawing of a day: Plan A as planned (dashed) and the stops actually visited, in order (solid). */
import { useTranslations } from "next-intl";
import type { RoutePoint } from "@/domain/journal";
import { fitPoints } from "@/lib/sketch";

const W = 320;
const H = 180;
const PAD = 16;

export function RouteSketch({ planned, route, colour }: { planned: RoutePoint[]; route: RoutePoint[]; colour: string }) {
  const t = useTranslations("journal.sketch");
  if (!planned.length && !route.length) return null;
  const at = fitPoints([...planned, ...route], { w: W, h: H, pad: PAD });
  const line = (pts: RoutePoint[]) => pts.map((p) => at(p)).map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ");
  const label = t("label", { planned: planned.length, visited: route.length, order: route.map((p) => p.name).join(", ") || t("none") });
  return (
    <figure className="grid gap-1.5" data-route-sketch>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="w-full max-w-[420px] rounded-lg border-2 border-line bg-sunk">
        <polyline points={line(planned)} fill="none" stroke="var(--mute)" strokeWidth={2} strokeDasharray="5 5" strokeLinejoin="round" />
        {planned.map((p, k) => {
          const q = at(p);
          return <circle key={`p${k}`} cx={q.x} cy={q.y} r={3.5} fill="var(--bg)" stroke="var(--mute)" strokeWidth={1.5} />;
        })}
        <polyline points={line(route)} fill="none" stroke={colour} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        {route.map((p, k) => {
          const q = at(p);
          return (
            <g key={`r${k}`}>
              <circle cx={q.x} cy={q.y} r={8} fill={colour} stroke="var(--bg)" strokeWidth={2} />
              <text x={q.x} y={q.y + 3.5} textAnchor="middle" fontSize={10} fontWeight={700} fill="#fff">{k + 1}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 text-[13px] text-mute">
        <span><span aria-hidden className="mr-1 inline-block w-5 border-t-2 border-dashed border-mute align-middle" />{t("planned")}</span>
        <span><span aria-hidden className="mr-1 inline-block w-5 border-t-[3px] align-middle" style={{ borderColor: colour }} />{t("taken")}</span>
      </figcaption>
    </figure>
  );
}
