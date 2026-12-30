"use client";
/** Where a leg's fare comes from (D125): the table of the city the leg starts in, as its pack wrote it. */
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { taxiBand } from "@/city-packs/fares";
import type { CityPack, Source } from "@/city-packs/types";
import { Money } from "@/features/budget/MoneyText";
import { clock, fmtKm } from "@/lib/display";
import { fmtDuration } from "@/lib/time";
import type { Leg } from "./legs";

const LOCALE = "en-GB";
const list = new Intl.ListFormat("en", { type: "conjunction" });
const day = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** A tariff's own distance, exactly as written (a journey's is rounded; "every 131 m" must not be). */
const dist = (metres: number) =>
  new Intl.NumberFormat(LOCALE, { style: "unit", unit: metres >= 1000 ? "kilometer" : "meter", maximumFractionDigits: 2 }).format(metres >= 1000 ? metres / 1000 : metres);

/** Null: the pack has no table for this mode, or the fare isn't from one (a looked-up route, a leg outside the city). */
export function FareBasis({ leg, city, currency }: { leg: Leg; city: CityPack | null; currency: string }) {
  const t = useTranslations("route.fare");
  const { route, mode } = leg;
  const tables = city?.fares.tables;
  if (!tables || route.fare == null || mode === "walk" || route.quality === "known") return null;
  const m = (n: number) => <Money amount={n} currency={currency} />;
  let said: ReactNode;
  let from: { note: string; source: Source | null };
  if (mode === "transit") {
    const f = tables.transit;
    if (!f) return null;
    from = f;
    const tb = f.table;
    const fare = () => m(route.fare!);
    const first = tb.kind === "steps" ? tb.steps[0] : null;
    said =
      tb.kind === "flat" ? (
        t.rich("flat", { operator: f.operator, fare })
      ) : (
        <>
          {t.rich("transit", { operator: f.operator, fare, distance: fmtKm(route.meters) })}{" "}
          {tb.kind === "bands"
            ? t.rich("bands", { fare: () => m(tb.bands[0][1]), first: dist(tb.bands[0][0] * 1000) })
            : first && t.rich("steps", { base: () => m(tb.base), first: dist(tb.baseKm * 1000), add: () => m(first.add), every: dist(first.everyKm * 1000) })}
        </>
      );
  } else if (mode === "drive") {
    const f = tables.taxi;
    if (!f) return null;
    from = f;
    const b = taxiBand(f, leg.depart);
    const values = { operator: f.operator, base: () => m(b.flag), first: dist(b.flagM), step: () => m(b.step), every: dist(b.stepM) };
    const hours = list.format(f.bands.filter((x) => x.label === b.label).map((x) => `${clock(x.from)}–${clock(x.to)}`));
    said = f.bands.length > 1 ? t.rich("taxiBand", { ...values, band: b.label, hours }) : t.rich("taxi", values);
  } else {
    const f = tables.cycle;
    if (!f) return null;
    from = f;
    const fee = () => m(f.fee);
    const every = fmtDuration(f.everyMinutes);
    said =
      f.firstFee === f.fee && f.firstMinutes === f.everyMinutes
        ? t.rich("cycleEven", { name: f.name, fee, every })
        : t.rich("cycle", { name: f.name, first: () => m(f.firstFee), firstTime: fmtDuration(f.firstMinutes), fee, every });
  }
  const { note, source } = from;
  return (
    <p data-fare-basis>
      {said} {note}
      {source && (
        <>
          {" "}
          <a href={source.url} target="_blank" rel="noreferrer" className="underline">
            {source.checked ? t("sourceRead", { date: day.format(new Date(`${source.checked}T12:00:00Z`)) }) : t("source")}
          </a>
        </>
      )}
    </p>
  );
}
