"use client";
/** A leg's route panel (D62): the steps of a looked-up route, and where each figure comes from. */
import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CityPack, CrowdEvent, RouteStep } from "@/city-packs/types";
import { clock, fmtKm } from "@/lib/display";
import { textOn } from "@/lib/colour";
import { fmtDuration } from "@/lib/time";
import type { DirectionsId, NamedPoint } from "@/providers/directions";
import { providers } from "@/providers/registry";
import { SPEED_KMH } from "@/providers/routing/usual";
import { FareBasis } from "./FareBasis";
import type { Leg } from "./legs";

/** A line nobody gave a colour, and buses (their numbers aren't the metro's line codes). */
const PLAIN = "#666666";
const BUS = "#0068B7";

function Step({ s, lines }: { s: RouteStep; lines: CityPack["lines"] }) {
  const t = useTranslations("route");
  const chip = (label: string, bg: string) => (
    <span className="min-w-14 rounded px-1.5 py-0.5 text-center text-[11.5px] font-bold" style={{ background: bg, color: textOn(bg) }}>
      {label}
    </span>
  );
  const row = (left: React.ReactNode, mid: React.ReactNode, minutes: number) => (
    <li className="grid grid-cols-[auto_1fr_auto] items-center gap-2 py-0.5">
      {left}
      <span className="text-ink">{mid}</span>
      <span className="num">{fmtDuration(minutes)}</span>
    </li>
  );
  if (s.kind === "walk") return row(chip(t("walkChip"), "#8A94A3"), t("walkStep", { distance: fmtKm(s.metres) }), s.minutes);
  if (s.kind === "hike") return row(chip(t("hikeChip"), "#4d7c0f"), s.text, s.minutes);
  if (s.kind === "intercity") return row(chip(t(s.mode === "train" ? "trainChip" : "busChip"), "#5b4bb7"), `${s.label}: ${t("lineStep", { from: s.from, to: s.to })}`, s.minutes);
  const line = s.kind === "subway" && Object.hasOwn(lines, s.line) ? lines[s.line] : null;
  const label = s.kind === "bus" ? t("bus", { line: s.line }) : line?.name ?? t("line", { line: s.line });
  const bg = s.kind === "bus" ? BUS : line?.colour ?? PLAIN;
  return row(chip(label, bg), <>{t("lineStep", { from: s.from, to: s.to })}<span className="text-mute"> · {t("stops", { count: s.stops })}</span></>, s.minutes);
}

interface Props {
  id: string;
  leg: Leg;
  from: NamedPoint;
  to: NamedPoint;
  /** the pack where the leg starts, else the day's: its fare tables, line colours and stored routes */
  city: CityPack | null;
  /** the map app of the country the leg starts in */
  app: DirectionsId;
  event: CrowdEvent | null;
  currency: string;
}

export function RoutePanel({ id, leg, from, to, city, app, event, currency }: Props) {
  const t = useTranslations("route");
  const apps = useTranslations("export.route");
  const { route, mode } = leg;
  const routed = route.quality === "routed";
  const url = providers().directions(app).url(from, to, mode);
  const changes = route.steps.filter((s) => s.kind === "subway" || s.kind === "bus").length - 1;
  // how the time was reached when nobody looked the journey up; a fare only where the pack has a table for it
  let basis: string | null = null;
  if (mode === "walk") basis = t("walk");
  else if (route.quality === "estimate")
    basis =
      mode !== "transit" ? t("time.speed", { speed: SPEED_KMH[mode] })
      : route.fare != null && city?.routesFrom ? t("time.looked", { app: city.routesFrom })
      : t("time.transit");
  return (
    <div id={id} data-route-panel className="mb-1 ml-6 grid gap-2 rounded-lg border-2 border-line bg-sunk/50 p-3 text-[13px] text-mute">
      {leg.depart != null && <p className="num font-semibold text-ink">{t("leaves", { time: clock(leg.depart) })}</p>}
      {route.quality === "known" && route.steps.length > 0 && (
        <>
          <p>
            <b className="text-ink">{city?.routesFrom ? t("knownTitle", { app: city.routesFrom }) : t("knownTitleAny")}</b> · {t("knownMeta", { changes: Math.max(0, changes), date: city?.routesCheckedOn ?? "" })}
          </p>
          <ol className="grid">{route.steps.map((s, k) => <Step key={k} s={s} lines={city?.lines ?? {}} />)}</ol>
        </>
      )}
      {routed && (
        <p>
          {t.rich(mode === "drive" ? "streetsDrive" : "streets", {
            osm: (c) => <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">{c}</a>,
            fix: (c) => <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer" className="underline">{c}</a>,
          })}
        </p>
      )}
      {basis && <p>{basis}</p>}
      <FareBasis leg={leg} city={city} currency={currency} />
      {event && <p className="text-ink">{t("event", { title: event.title, detail: event.detail })}</p>}
      <a href={url} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 font-semibold text-action hover:underline">
        <ExternalLink aria-hidden className="size-3.5" />
        {t("open", { app: apps(app) })}
      </a>
    </div>
  );
}
