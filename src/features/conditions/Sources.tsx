"use client";
/** "Sources and cross-checks": weather, the rush-hour sources and their consensus, crowd events. */
import { useTranslations } from "next-intl";
import { eventNear, rushQuorum, rushWindows, spots } from "@/domain/traffic";
import type { TripView } from "@/features/planner/derive";
import { clock } from "@/lib/display";

const span = (w: [number, number] | null) => (w ? `${clock(w[0])}–${clock(w[1])}` : "–");

export function Sources({ view, weather, forecast }: { view: TripView; weather: string[] | null; forecast: boolean }) {
  const t = useTranslations("conditions");
  // each day's own city (D127): a trip through three cities cites all three
  const cities = view.cities.filter((c) => c.rush.length > 0);
  const events = view.cities.flatMap((c) => c.events.filter((e) => view.days.some((d) => d.city === c && d.date === e.date && eventNear(e, spots(d.plans[0]?.items ?? [])))));
  return (
    <section aria-labelledby="sources-h" className="grid gap-2 panel-flat p-4 text-[13.5px]" data-sources-section>
      <h2 id="sources-h" className="a2b-title text-[19px]">{t("sourcesTitle")}</h2>
      <p data-sources>
        {weather == null ? t("loading") : weather.length ? t("sources", { sources: weather.join(" · ") }) : t("noSources")}
        {forecast ? ` ${t("forecastRange")}` : ""} {t("sunCalc")}
      </p>
      {cities.map((city) => (
        <div key={city.id} data-rush-sources>
          <h3 className="font-semibold">{cities.length > 1 ? `${t("rushTitle")}: ${city.name}` : t("rushTitle")}</h3>
          <ul className="mt-1 grid gap-0.5">
            {city.rush.map((s) => (
              <li key={s.key}>
                {s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="underline">{s.short}</a> : s.short}
                <span className="num text-mute"> · {t("rushSpan", { am: span(s.am), pm: span(s.pm) })}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1">
            {t("rushConsensus", { n: rushQuorum(city), of: city.rush.length, windows: rushWindows(city).map(span).join(", ") })}
          </p>
        </div>
      ))}
      {events.length > 0 && (
        <div data-event-sources>
          <h3 className="font-semibold">{t("eventsTitle")}</h3>
          <ul className="mt-1 grid gap-1">
            {events.map((e) => (
              <li key={e.date + e.title}>
                <b className="font-semibold">{e.title}</b>:{" "}
                {e.sources.map((s, k) => (
                  <span key={k}>
                    {k > 0 && "; "}
                    {s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="underline">{s.says}</a> : s.says}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
