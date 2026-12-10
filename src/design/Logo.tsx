"use client";
/**
 * A2B wordmark: "A" and "B" joined by an arc. In the live version the sun on the arc is a
 * slider (drag, click or arrow keys) that sets the theme from high sun to deep night.
 */
import { useTranslations } from "next-intl";
import { useId, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { setSun, useSun } from "./sun-store";
import { knobPosition, sunTheme } from "./sun-theme";

export function LogoMark({ size = 30 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="block rounded-[8px]">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2266" />
          <stop offset=".55" stopColor="#8e3b94" />
          <stop offset=".82" stopColor="#f0607a" />
          <stop offset="1" stopColor="#ff9a4d" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${id}s)`} />
      <line x1="6" x2="58" y1="44" y2="44" stroke="#fff" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 44 A20 20 0 0 1 52 44" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="32" cy="24" r="6.5" fill="#ffd27a" stroke="#fff" strokeWidth="2.5" />
      <circle cx="12" cy="44" r="5" fill="#fff" />
      <circle cx="52" cy="44" r="5" fill="#fff" />
    </svg>
  );
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

function pFromPointer(svg: SVGSVGElement, e: PointerEvent): number {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const q = pt.matrixTransform(svg.getScreenCTM()!.inverse());
  let ph = Math.atan2(104 - q.y, 150 - q.x);
  if (ph < 0) ph = q.x < 150 ? 0 : Math.PI; // below the baseline: snap to the nearer end
  return clamp((ph / Math.PI - 0.07) / 0.86);
}

export function LogoWord({ height = 30, ink = "#fff", live = false }: { height?: number; ink?: string; live?: boolean }) {
  const id = useId().replace(/:/g, "");
  const ref = useRef<SVGSVGElement>(null);
  const dragging = useRef<number | null>(null);
  const t = useTranslations("theme");
  const { p, altitude, phase } = useSun();
  const ring = ink === "#fff" ? "#2a2266" : "#fff";
  const { x, y } = knobPosition(p);
  const moon = Math.min(1, Math.max(0, (-altitude - 1) / 7));
  const fill = moon > 0.5 ? "#eef0ff" : sunTheme(altitude).vars["--sunfill"];
  const glow = Math.min(1, Math.max(0, altitude / 30)) * 0.45 + (altitude > -2 && altitude < 6 ? 0.25 : 0);

  const onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const next = { ArrowLeft: p - step, ArrowDown: p - step, ArrowRight: p + step, ArrowUp: p + step, Home: 0, End: 1 }[e.key];
    if (next == null) return;
    e.preventDefault();
    setSun(clamp(next));
  };

  return (
    <svg
      ref={ref}
      height={height}
      viewBox="0 0 300 112"
      role={live ? "group" : "img"}
      aria-label="A2B"
      className={live ? "cursor-grab touch-none select-none active:cursor-grabbing" : undefined}
      onPointerDown={
        live
          ? (e) => {
              e.preventDefault();
              dragging.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              setSun(pFromPointer(e.currentTarget, e));
            }
          : undefined
      }
      onPointerMove={live ? (e) => dragging.current === e.pointerId && setSun(pFromPointer(e.currentTarget, e)) : undefined}
      onPointerUp={live ? () => (dragging.current = null) : undefined}
      onPointerCancel={live ? () => (dragging.current = null) : undefined}
    >
      <defs>
        <linearGradient id={`${id}a`} x1="0" x2="1">
          <stop offset="0" stopColor="#d6336c" />
          <stop offset=".55" stopColor="#ff7f55" />
          <stop offset="1" stopColor="#ffc46b" />
        </linearGradient>
        <mask id={`${id}m`}>
          <rect x="-40" y="-40" width="80" height="80" fill="#fff" />
          <circle cx={(7 + 34 * (1 - moon)).toFixed(1)} cy="-6" r="14" fill="#000" />
        </mask>
      </defs>
      <path fill={ink} fillRule="evenodd" d="M0 104 L29 18 H45 L74 104 H56 L50 85 H24 L18 104 Z M29 70 H45 L37 44 Z" />
      <path
        fill={ink}
        fillRule="evenodd"
        d="M226 18 H266 C285 18 295 28 295 42 C295 51 290 57 282 60 C293 63 300 71 300 83 C300 97 289 104 272 104 H226 Z M244 33 V54 H264 C272 54 277 50 277 43.5 C277 37 272 33 264 33 Z M244 68 V89 H268 C277 89 282 85 282 78.5 C282 72 277 68 268 68 Z"
      />
      <path d="M80 104 A70 70 0 0 1 220 104" fill="none" stroke={ink} strokeWidth="19" strokeLinecap="round" />
      <path d="M80 104 A70 70 0 0 1 220 104" fill="none" stroke={`url(#${id}a)`} strokeWidth="12" strokeLinecap="round" />
      {live ? (
        <g
          transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
          role="slider"
          tabIndex={0}
          aria-label={t("slider")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(p * 100)}
          aria-valuetext={t("value", { phase: t(`phase.${phase}`), side: altitude > -1 ? "light" : "dark" })}
          onKeyDown={onKey}
          className="outline-none [&:focus-visible>.ring]:stroke-[var(--action)]"
        >
          <circle r="27" fill={fill} opacity={glow.toFixed(2)} />
          <circle className="ring" r="17.5" fill={ring} strokeWidth="4" stroke="transparent" />
          <circle r="15" fill={fill} mask={`url(#${id}m)`} />
          <circle r="30" fill="transparent" />
        </g>
      ) : (
        <circle cx="150" cy="34" r="16" fill="#ffd27a" stroke={ring} strokeWidth="4" />
      )}
    </svg>
  );
}
