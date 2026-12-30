"use client";
/**
 * One graph per day (D66): Weather (sky by real sun altitude, sun arc, snow or rain),
 * Temperature (live hourly or a diurnal model) or Traffic (rush consensus, crowd events, legs),
 * over 05:00–24:00 with the day's stops underneath. Hover or ←/→ reads the hours aloud.
 */
import { CarFront, CloudSnow, Thermometer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CityPack } from "@/city-packs/types";
import { clamp, dayModel, GRAPH_FROM, GRAPH_MODES, GRAPH_TO, readout, type GraphLeg } from "@/domain/day-graph";
import { spots } from "@/domain/traffic";
import { useDayWeather } from "@/features/conditions/trip-weather";
import { anyFall } from "@/providers/weather";
import type { DayView, PlanView } from "@/features/planner/derive";
import type { Leg } from "@/features/planner/legs";
import { useSun } from "@/design/sun-store";
import { clock } from "@/lib/display";
import { parseHM } from "@/lib/time";
import { cn } from "@/lib/utils";
import { mount, roadScene, setVisible, snowScene, unmount, type Scene } from "./anim";
import { useGraphStore, type GraphPlace } from "./graph-store";
import { geometry, GraphSvg } from "./GraphSvg";
import { useGraphText } from "./text";

const ICON = { weather: CloudSnow, temp: Thermometer, traffic: CarFront } as const;

interface Props {
  day: DayView;
  plan: PlanView;
  legs?: Map<string, Leg>;
  city: CityPack | null;
  place: GraphPlace;
  big?: boolean;
}

export function ModeSwitch({ place }: { place: GraphPlace }) {
  const t = useTranslations("graph");
  const mode = useGraphStore((s) => s[place]);
  const set = useGraphStore((s) => s.set);
  return (
    <div role="group" aria-label={t("modesLabel")} className="inline-flex w-fit rounded-full border-[2.5px] border-edge bg-surface p-0.5" data-graph-modes>
      {GRAPH_MODES.map((m) => {
        const Icon = ICON[m];
        return (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => set(place, m)}
            className={cn("inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-bold text-ink hover:bg-pop hover:text-pop-ink", mode === m && "bg-ink text-surface hover:bg-ink hover:text-surface")}>
            <Icon aria-hidden className="size-3.5" />
            {t(`modes.${m}`)}
          </button>
        );
      })}
    </div>
  );
}

export function DayGraph({ day, plan, legs, city, place, big = false }: Props) {
  const t = useTranslations("graph");
  const say = useGraphText();
  const mode = useGraphStore((s) => s[place]);
  const hydrate = useGraphStore((s) => s.hydrate);
  useEffect(hydrate, [hydrate]);
  const w = useDayWeather(day.day.id);
  const theme = useSun().p > 0.5;
  const plotRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [W, setW] = useState(0);
  const [at, setAt] = useState<number | null>(null);

  const model = useMemo(() => {
    const stops = plan.items.flatMap((it) => {
      const s = parseHM(it.startTime);
      return s == null || it.type !== "place" ? [] : [{ id: it.id, label: plan.labels.get(it.id) ?? "", name: it.name, start: s, end: s + (it.durationMinutes ?? 30) }];
    });
    const graphLegs: GraphLeg[] = [...(legs?.values() ?? [])].flatMap((l) =>
      l.depart == null ? [] : [{ depart: l.depart, minutes: Math.round(l.route.seconds / 60), mode: l.mode, fromName: plan.items.find((i) => i.id === l.fromId)?.name ?? "" }],
    );
    return dayModel({
      date: day.date,
      sun: w?.sun ?? day.sun,
      city: w ? w.city : city,
      normal: w?.daily ? { hi: w.daily.hi, lo: w.daily.lo } : day.normal,
      snowChance: w?.daily?.precipChance ?? day.snowChance,
      anyFall: w?.daily ? anyFall(w.daily) : day.anyFall && "typical",
      hours: w?.hours ?? null,
      stops,
      legs: graphLegs,
      near: spots(plan.items),
    });
  }, [day, plan, legs, city, w]);

  // width follows the card
  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const g = W ? geometry(W, big) : null;
  const seed = day.n * 7 + (big ? 1 : 0);

  // the canvas: one per graph, redrawn on mode, size, data, plan and theme
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = g.W * dpr;
    cv.height = g.ph * dpr;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scene: Scene =
      mode === "weather" && model.sun ? snowScene(model, g.W, g.ph, big, seed)
      : mode === "traffic" && model.city ? roadScene(model, g.W, g.ph, big, seed, g.X)
      : { kind: "none", W: g.W, ph: g.ph };
    const live = mount(ctx, scene);
    const io = new IntersectionObserver(([e]) => setVisible(live, e.isIntersecting));
    io.observe(cv);
    return () => {
      io.disconnect();
      unmount(live);
    };
    // g is derived from W and big
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, W, big, model, seed, theme]);

  const minuteAt = (clientX: number) => {
    const r = plotRef.current!.getBoundingClientRect();
    return GRAPH_FROM + ((clientX - r.left) / r.width) * (GRAPH_TO - GRAPH_FROM);
  };
  const show = (m: number) => setAt(clamp(Math.round(m / 5) * 5, GRAPH_FROM, GRAPH_TO));
  const text = at == null ? "" : [clock(at), ...readout(model, mode, at).map(say)].join(" · ");
  const x = at != null && g ? g.X(at) : 0;
  const tipLeft = g ? (x > g.W * 0.55 ? undefined : x + 10) : 0;
  const tipRight = g && x > g.W * 0.55 ? g.W - x + 10 : undefined;
  const liveId = `graph-read-${place}-${day.day.id}`;

  return (
    <div className="mt-2 print:hidden" data-graph={place} data-graph-day={day.n} data-mode={mode}>
      {place === "card" && (
        <div className="mb-1.5 flex justify-end">
          <ModeSwitch place={place} />
        </div>
      )}
      <div
        ref={plotRef}
        tabIndex={0}
        role="group"
        aria-label={t("plotLabel", { n: day.n, mode: t(`modes.${mode}`) })}
        aria-describedby={liveId}
        data-plot
        className="relative overflow-hidden rounded-lg border border-ink/15 outline-none focus-visible:ring-2 focus-visible:ring-action"
        style={{ height: big ? 300 : 96 }}
        onPointerMove={(e) => show(minuteAt(e.clientX))}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onFocus={() => at == null && show(720)}
        onKeyDown={(e) => {
          if (e.key === "Escape") return setAt(null);
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          const step = e.shiftKey ? 60 : 15;
          show((at ?? 720) + (e.key === "ArrowRight" ? step : -step));
        }}
      >
        {g && <GraphSvg M={model} mode={mode} g={g} gid={`dg-${place}-${day.day.id}`} seed={seed} colour={day.colour} />}
        <canvas ref={canvasRef} aria-hidden data-graph-canvas className="pointer-events-none absolute inset-x-0 top-0" style={{ width: g?.W ?? 0, height: g?.ph ?? 0 }} />
        {at != null && g && (
          <i aria-hidden data-cursor className="pointer-events-none absolute top-0 w-px bg-ink/80" style={{ left: x, height: g.ph }} />
        )}
        <div
          id={liveId}
          role="status"
          aria-live="polite"
          data-readout
          className={cn(
            "pointer-events-none absolute top-1 rounded-md border-2 border-line bg-surface/95 px-1.5 py-0.5 leading-snug shadow-sm",
            big ? "max-w-[70%] text-[13.5px]" : "max-w-[60%] text-[11.5px]",
            at == null && "sr-only",
          )}
          style={at == null ? undefined : { left: tipLeft, right: tipRight }}
        >
          {text}
        </div>
      </div>
    </div>
  );
}
