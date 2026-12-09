"use client";
/**
 * The day's sky from 05:00 to 23:00: colour = the real sky at each minute, the white curve =
 * sun altitude, bars below = scheduled stops in the day colour, hatching = weekday rush hours.
 */
import { useTranslations } from "next-intl";
import type { CityPack } from "@/city-packs";
import type { Item } from "@/domain/types";
import { DEFAULT_MINUTES } from "@/lib/kinds";
import { RIBBON_END, RIBBON_START, ribbonX, skyStops } from "@/lib/sky";
import { altitudeAt, type SunDay } from "@/lib/sun";
import { fmtHM, parseHM, weekday } from "@/lib/time";

const Y = (a: number) => Math.min(49, Math.max(1, 50 - ((a + 24) / 60) * 50));

/** Consensus weekday rush windows: the span most sources agree on. */
function rushWindows(city: CityPack | null): [number, number][] {
  if (!city?.rush.length) return [];
  const med = (xs: number[]) =>
    [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const out: [number, number][] = [];
  for (const k of ["am", "pm"] as const) {
    const ws = city.rush
      .map((r) => r[k])
      .filter((w): w is [number, number] => !!w);
    if (ws.length)
      out.push([med(ws.map((w) => w[0])), med(ws.map((w) => w[1]))]);
  }
  return out;
}

interface Props {
  id: string;
  sun: SunDay;
  date: string;
  colour: string;
  items: Item[];
  labels: Map<string, string>;
  city: CityPack | null;
  holiday: boolean;
}

export function SkyRibbon({
  id,
  sun,
  date,
  colour,
  items,
  labels,
  city,
  holiday,
}: Props) {
  const t = useTranslations("planner");
  const stops = skyStops(sun, 15);
  const top = altitudeAt(sun, sun.noon);
  const pts = stops
    .map((s) => `${(s.offset * 10).toFixed(1)},${Y(s.altitude).toFixed(1)}`)
    .join(" ");
  const wd = weekday(date);
  const rush = wd === 0 || wd === 6 || holiday ? [] : rushWindows(city);
  const gid = `sky-${id}`;
  return (
    <div className="mt-2">
      <div
        role="img"
        aria-label={t("skyLabel", {
          rise: fmtHM(sun.rise),
          alt: Math.round(top),
          noon: fmtHM(sun.noon),
          set: fmtHM(sun.set),
        })}
        className="relative overflow-hidden rounded-lg border border-ink/15"
      >
        <svg
          viewBox="0 0 1000 50"
          preserveAspectRatio="none"
          aria-hidden
          className="block h-[50px] w-full"
        >
          <defs>
            <linearGradient id={gid}>
              {stops.map((s) => (
                <stop
                  key={s.offset}
                  offset={`${s.offset.toFixed(2)}%`}
                  stopColor={s.colour}
                />
              ))}
            </linearGradient>
          </defs>
          <rect width="1000" height="50" fill={`url(#${gid})`} />
          <line
            x1="0"
            x2="1000"
            y1={Y(0)}
            y2={Y(0)}
            stroke="#fff"
            strokeOpacity=".45"
            strokeDasharray="2 4"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={pts}
            fill="none"
            stroke="#fff"
            strokeOpacity=".8"
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span
          className="absolute size-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#fff6d8] shadow-[0_0_0_3px_#ffe2a066]"
          style={{ left: `${ribbonX(sun.noon)}%`, top: Y(top) }}
        />
        <span
          className="num absolute -translate-x-1/2 text-[11.5px] font-[650] whitespace-nowrap text-[#1d2050]"
          style={{ left: `${ribbonX(sun.noon)}%`, top: Y(top) + 8 }}
        >
          {Math.round(top)}°
        </span>
        <div className="relative h-4 border-t border-ink/12 bg-surface">
          {rush.map(([a, b]) => (
            <i
              key={a}
              title={t("rushHour", { from: fmtHM(a), to: fmtHM(b) })}
              className="absolute bottom-0 h-1 bg-[repeating-linear-gradient(135deg,var(--warn)_0_3px,transparent_3px_6px)]"
              style={{
                left: `${ribbonX(a)}%`,
                width: `${ribbonX(b) - ribbonX(a)}%`,
              }}
            />
          ))}
          {items.map((it) => {
            const s = parseHM(it.startTime);
            if (s == null) return null;
            const e = s + (it.durationMinutes ?? DEFAULT_MINUTES[it.kind]);
            const label = labels.get(it.id);
            return (
              <i
                key={it.id}
                title={`${label ? `${label}. ` : ""}${it.name} ${it.startTime}`}
                className="absolute top-[3px] h-[10px] rounded-[3px] border border-black/40"
                style={{
                  left: `${ribbonX(s)}%`,
                  width: `${Math.max(0.8, ribbonX(e) - ribbonX(s))}%`,
                  background: colour,
                }}
              />
            );
          })}
        </div>
      </div>
      <div className="num relative mt-0.5 h-4 text-[11.5px] text-mute">
        {/* sunrise/sunset near an end take the end's place instead of overlapping it */}
        {(() => {
          const early = sun.rise - RIBBON_START < 75;
          const late = RIBBON_END - sun.set < 75;
          return (
            <>
              <span
                className={early ? "absolute left-0" : "absolute -translate-x-1/2 whitespace-nowrap"}
                style={early ? undefined : { left: `${ribbonX(sun.rise)}%` }}
              >
                ↑ {fmtHM(sun.rise)}
              </span>
              <span
                className={late ? "absolute right-0" : "absolute -translate-x-1/2 whitespace-nowrap"}
                style={late ? undefined : { left: `${ribbonX(sun.set)}%` }}
              >
                ↓ {fmtHM(sun.set)}
              </span>
              {!early && <span className="absolute left-0">{fmtHM(RIBBON_START)}</span>}
              {!late && <span className="absolute right-0">{fmtHM(RIBBON_END)}</span>}
            </>
          );
        })()}
      </div>
    </div>
  );
}
