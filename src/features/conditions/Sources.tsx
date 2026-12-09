"use client";
/** "Sources and cross-checks": weather, the rush-hour sources and their consensus, crowd events. */
import { useTranslations } from "next-intl";
import { rushQuorum, rushWindows } from "@/domain/traffic";
import type { TripView } from "@/features/planner/derive";
import { fmtHM } from "@/lib/time";

const span = (w: [number, number] | null) => (w ? `${fmtHM(w[0])}–${fmtHM(w[1])}` : "–");

export function Sources({ view, weather, forecast }: { view: TripView; weather: string[] | null; forecast: boolean }) {
  const t = useTranslations("conditions");
  const city = view.city;
  const dates = new Set(view.days.map((d) => d.date));
  const events = (city?.events ?? []).filter((e) => dates.has(e.date));
  return (
    <section aria-labelledby="sources-h" className="grid gap-2 rounded-xl border border-line bg-surface p-4 text-[13.5px]" data-sources-section>
      <h2 id="sources-h" className="a2b-title text-[19px]">{t("sourcesTitle")}</h2>
      <p data-sources>
        {weather == null ? t("loading") : weather.length ? t("sources", { sources: weather.join(" · ") }) : t("noSources")}
        {forecast ? ` ${t("forecastRange")}` : ""} {t("sunCalc")}
      </p>
      {city && city.rush.length > 0 && (
        <div data-rush-sources>
          <h3 className="font-semibold">{t("rushTitle")}</h3>
          <ul className="mt-1 grid gap-0.5">
            {city.rush.map((s) => (
              <li key={s.key}>
                <a href={s.url} target="_blank" rel="noreferrer" className="underline">{s.short}</a>
                <span className="num text-mute"> · {t("rushSpan", { am: span(s.am), pm: span(s.pm) })}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1">
            {t("rushConsensus", { n: rushQuorum(city), of: city.rush.length, windows: rushWindows(city).map(span).join(", ") })}
          </p>
        </div>
      )}
      {events.length > 0 && (
        <div data-event-sources>
          <h3 className="font-semibold">{t("eventsTitle")}</h3>
          <ul className="mt-1 grid gap-1">
            {events.map((e) => (
              <li key={e.title}>
                <b className="font-semibold">{e.title}</b>: {e.sources.join("; ")}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
