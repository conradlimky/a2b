"use client";
/** A leg's route panel (D62): the steps of a looked-up route, and where each figure comes from. */
import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { seoulTaxiBand } from "@/city-packs/seoul";
import type { CityPack, CrowdEvent, RouteStep } from "@/city-packs/types";
import { Money } from "@/features/budget/MoneyText";
import { clock, fmtKm } from "@/lib/display";
import { textOn } from "@/lib/colour";
import { fmtDuration } from "@/lib/time";
import type { NamedPoint } from "@/providers/directions";
import { providers } from "@/providers/registry";
import { SPEED_KMH } from "@/providers/routing/usual";
import type { Leg } from "./legs";

/** Seoul subway line colours (official), for the step chips. */
const LINE: Record<string, string> = {
  "1": "#0052A4", "2": "#00A84D", "3": "#EF7C1C", "4": "#00A5DE", "5": "#996CAC", "6": "#CD7C2F",
  "7": "#747F00", "8": "#E6186C", "9": "#BDB092", S: "#D4003B", K: "#0054A6", U: "#B0CE18",
};
const LINE_NAME: Record<string, string> = { S: "Sinbundang", K: "Gyeonggang", U: "Ui-Sinseol" };

function Step({ s }: { s: RouteStep }) {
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
  if (s.kind === "intercity") return row(chip(t("busChip"), "#5b4bb7"), `${s.label}: ${t("lineStep", { from: s.from, to: s.to })}`, s.minutes);
  const label = s.kind === "subway" ? LINE_NAME[s.line] ?? t("line", { line: s.line }) : t("bus", { line: s.line });
  const bg = s.kind === "subway" ? LINE[s.line] ?? "#666666" : "#0068B7";
  return row(chip(label, bg), <>{t("lineStep", { from: s.from, to: s.to })}<span className="text-mute"> · {t("stops", { count: s.stops })}</span></>, s.minutes);
}

interface Props {
  id: string;
  leg: Leg;
  from: NamedPoint;
  to: NamedPoint;
  city: CityPack | null;
  event: CrowdEvent | null;
  currency: string;
}

export function RoutePanel({ id, leg, from, to, city, event, currency }: Props) {
  const t = useTranslations("route");
  const { route, mode } = leg;
  const seoul = city?.id === "seoul";
  const routed = route.quality === "routed";
  const m = (n: number) => <Money amount={n} currency={currency} />;
  const directions = city?.directions ?? "google";
  const url = providers().directions(directions).url(from, to, mode);
  const changes = route.steps.filter((s) => s.kind === "subway" || s.kind === "bus").length - 1;
  let basis: React.ReactNode;
  if (mode === "walk") basis = t("walk");
  else if (!seoul) basis = routed ? null : mode === "transit" ? t("genericTransit") : t("generic", { speed: SPEED_KMH[mode] });
  else if (mode === "transit")
    basis = route.quality === "known" ? null : t.rich("transitTable", { fare: () => m(route.fare ?? 0), distance: fmtKm(route.meters) });
  else if (mode === "drive") {
    const b = seoulTaxiBand(leg.depart);
    basis = t.rich("taxi", { band: t(`bands.${b.band}`), base: () => m(b.base), step: () => m(b.step) });
  } else basis = t.rich("bike", { fee: () => m(1000) });
  return (
    <div id={id} data-route-panel className="mb-1 ml-6 grid gap-2 rounded-lg border-2 border-line bg-sunk/50 p-3 text-[13px] text-mute">
      {leg.depart != null && <p className="num font-semibold text-ink">{t("leaves", { time: clock(leg.depart) })}</p>}
      {route.quality === "known" && route.steps.length > 0 && (
        <>
          <p>
            <b className="text-ink">{t("knownTitle")}</b> · {t("knownMeta", { changes: Math.max(0, changes), date: city?.routesCheckedOn ?? "" })}
          </p>
          <ol className="grid">{route.steps.map((s, k) => <Step key={k} s={s} />)}</ol>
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
      {event && <p className="text-ink">{t("event", { title: event.title, detail: event.detail })}</p>}
      <a href={url} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 font-semibold text-action hover:underline">
        <ExternalLink aria-hidden className="size-3.5" />
        {t("open", { app: directions === "kakao" ? "Kakao Map" : "Google Maps" })}
      </a>
    </div>
  );
}
