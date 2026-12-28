"use client";
/** A trip opened from the belt: its suitcase lies open and every thing in it is a section (D98). */
import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GroundBar } from "@/design/GroundBar";
import { caseGround, groundStyle } from "@/design/places";
import { dayStatus, tripPhase } from "@/domain/today";
import { UserMenu } from "@/features/account/UserMenu";
import { tripCode } from "@/features/belt/tag";
import { PresenceBar } from "@/features/live/PresenceBar";
import { NotificationBell } from "@/features/notifications/Bell";
import type { TripView } from "@/features/planner/derive";
import { TABS } from "@/features/planner/tabs";
import type { PlannerTab } from "@/features/planner/ui-store";
import { clock } from "@/lib/display";
import { fmtDateRange, fmtDay } from "@/lib/format";
import { minutesInTz } from "@/lib/time";
import { cn } from "@/lib/utils";
import { useStage } from "@/three/useStage";
import { buildCase, type CaseData, type CaseScene } from "./caseScene";
import { enterFromCase } from "./history";

/** trips whose lid has been opened in this tab: coming back finds the case open */
const opened = new Set<string>();

function caseData(view: TripView, words: { toGo: (n: number) => string; day: (n: number) => string }): CaseData {
  const { trip } = view.bundle;
  const now = Date.now();
  const phase = tripPhase(view.days, now);
  const d = view.days[phase.phase === "during" ? phase.index : 0];
  const mins = d && phase.phase === "during" ? minutesInTz(now, d.tz) : null;
  const stops = dayStatus((d?.plans[0]?.items ?? []).filter((i) => i.type === "place"), mins).filter((s) => s.status !== "done");
  return {
    id: trip.id,
    code: tripCode(trip),
    when: trip.startDate ? fmtDateRange(trip.startDate, trip.endDate) : "",
    routes: view.days
      .map((x) => ({
        colour: x.colour,
        points: (x.plans[0]?.items ?? []).flatMap((i) => (i.type === "place" && i.lat != null && i.lng != null ? [{ lat: i.lat, lng: i.lng }] : [])),
      }))
      .filter((r) => r.points.length > 1),
    phone: {
      top: d?.date ? fmtDay(d.date) : d ? words.day(d.n) : "",
      big: mins != null ? clock(mins) : phase.phase === "before" ? words.toGo(phase.daysToGo) : words.day(d?.n ?? 1),
      rows: stops.slice(0, 3).map((s) => ({ small: s.start != null ? clock(s.start) : words.day(d.n), text: s.item.name })),
    },
  };
}

export function CaseMenu({ view }: { view: TripView }) {
  const t = useTranslations("planner");
  const { trip } = view.bundle;
  const box = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<PlannerTab, HTMLElement>());
  const [hot, setHot] = useState<PlannerTab | null>(null);
  const [ready, setReady] = useState(false);
  // drawn once per visit: later edits show the next time the case is opened
  const [data] = useState(() => caseData(view, { toGo: (n) => t("daysToGo", { count: n }), day: (n) => t("day", { n }) }));
  const build = useMemo(() => buildCase(data), [data]);
  const { stage, scene, failed } = useStage<CaseScene>(box, build);

  useLayoutEffect(() => {
    if (!scene || !stage) return;
    const fit = () => scene.setTop(head.current!.offsetHeight);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(head.current!);
    const undo = [...labels.current].map(([tab, el]) => stage.pin(el, scene.things.get(tab)!, scene.spot(tab)));
    let live = true;
    void scene.open(!opened.has(trip.id)).then(() => live && setReady(true));
    opened.add(trip.id);
    return () => {
      live = false;
      ro.disconnect();
      undo.forEach((f) => f());
    };
  }, [scene, stage, trip.id]);
  useEffect(() => scene?.hover(hot), [scene, hot]);

  const go = async (tab: PlannerTab) => {
    if (scene && !failed) {
      setReady(false);
      setHot(null);
      await scene.enter(tab);
    }
    enterFromCase(tab);
  };
  const at = (e: { clientX: number; clientY: number }) => (scene && stage ? ((stage.pick(e, [...scene.things.values()])?.userData.id as PlannerTab) ?? null) : null);
  const flat = failed;

  return (
    <main id="main" className="ground printed relative min-h-dvh overflow-hidden outline-none" style={groundStyle(caseGround(trip.id))} data-case={ready || flat ? "open" : "opening"}>
      {!flat && (
        <div
          ref={box}
          className={cn("absolute inset-0 z-0", hot && "cursor-pointer")}
          onPointerMove={(e) => e.pointerType === "mouse" && ready && setHot(at(e))}
          onPointerLeave={() => setHot(null)}
          onClick={(e) => {
            const tab = ready ? at(e) : null;
            if (tab) void go(tab);
          }}
        />
      )}
      <div ref={head} className="pointer-events-none relative z-20 px-[max(3vw,16px)] pt-4 pb-2 [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_svg]:pointer-events-auto">
        <GroundBar label={t("allTrips")}>
          <PresenceBar className="flex items-center" />
          <NotificationBell />
          <UserMenu />
        </GroundBar>
        <h1 className="a2b-title mt-3 max-w-[16ch] text-[clamp(32px,4.6vw,68px)] leading-[0.95] font-extrabold tracking-[-0.04em] text-balance sm:max-w-none">{trip.title}</h1>
        <p className="mt-1.5 flex flex-wrap gap-x-4 text-[15px] font-semibold">
          <span>{trip.destinationLabel}</span>
          {trip.startDate && <span className="num">{fmtDateRange(trip.startDate, trip.endDate)}</span>}
        </p>
      </div>
      <nav aria-label={t("sections")}>
        <ul className={cn(flat && "grid grid-cols-2 gap-3 px-[max(3vw,16px)] py-6 sm:grid-cols-5")}>
          {TABS.map(({ id, icon: Icon }) => (
            <li
              key={id}
              ref={(el) => void (el ? labels.current.set(id, el) : labels.current.delete(id))}
              className={cn(!flat && "pointer-events-none absolute top-0 left-0 z-10 w-0 transition-opacity duration-200", !flat && !ready && "opacity-0", hot === id && "z-20")}
            >
              <button
                type="button"
                onClick={() => void go(id)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHot(id)}
                onFocus={() => setHot(id)}
                onBlur={() => setHot(null)}
                className={cn(
                  "case-label pointer-events-auto text-[13px] sm:text-[16px]",
                  flat ? "flex w-full items-center gap-2 !static !translate-none min-h-14 px-4" : "",
                  hot === id && "case-label-hot",
                )}
              >
                {flat && <Icon aria-hidden className="size-5" />}
                {t(`tabs.${id}`)}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
