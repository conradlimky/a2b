"use client";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SnowCap } from "@/design/SnowCap";
import { AddPlace } from "@/features/places/AddPlace";
import type { LatLng } from "@/lib/geo";
import { Thermo } from "@/design/Thermo";
import type { CityPack } from "@/city-packs";
import { fmtDay, fmtDeg } from "@/lib/format";
import { cn } from "@/lib/utils";
import { closedOn, type DayView } from "./derive";
import { ItemRow, LegRow } from "./ItemRow";
import { useLegs } from "./legs";
import { SkyRibbon } from "./SkyRibbon";
import { usePlannerUi } from "./ui-store";

interface Props {
  view: DayView;
  city: CityPack | null;
  currency: string;
  tripId: string;
  editable: boolean;
  bias: LatLng | null;
}

export function DayCard({ view, city, currency, tripId, editable, bias }: Props) {
  const t = useTranslations("planner");
  const { day, n, date, colour, sun, plans } = view;
  const [planIdx, setPlanIdx] = useState(0);
  const current = plans[Math.min(planIdx, plans.length - 1)];
  const hidden = usePlannerUi(
    (s) => s.hiddenPlans[current.plan.id] ?? current.plan.hiddenOnMap,
  );
  const { togglePlan, focusDay } = usePlannerUi.getState();
  const legs = useLegs(
    current.plan.id,
    current.items,
    city?.defaultMode === "transit" ? "transit" : "walk",
  ).data;
  const directions = city?.directions ?? "google";
  const byId = new Map(current.items.map((i) => [i.id, i]));
  // search near the day's first stop, else near the trip
  const first = current.items.find((i) => i.lat != null && i.lng != null);
  const firstPoint = first ? { lat: first.lat!, lng: first.lng! } : null;
  return (
    <section
      id={`day-${day.id}`}
      aria-labelledby={`dayh-${day.id}`}
      className="relative mt-7 scroll-mt-14 rounded-xl border border-line bg-surface p-3.5 sm:p-4"
    >
      <SnowCap seed={day.id} />
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <button
          type="button"
          onClick={() => focusDay(day.id)}
          className="flex items-center gap-2 text-left outline-none focus-visible:underline"
        >
          <i
            aria-hidden
            className="size-3.5 shrink-0 rounded-full ring-2 ring-white"
            style={{ background: colour }}
          />
          <h3 id={`dayh-${day.id}`} className="a2b-title text-[19px]">
            {t("day", { n })}
            {date && (
              <span className="ml-2 font-semibold tracking-normal text-mute">
                {fmtDay(date)}
              </span>
            )}
          </h3>
        </button>
        {view.holiday && (
          <span className="rounded bg-sunk px-1.5 text-[12px] font-semibold text-violet">
            {view.holiday}
          </span>
        )}
        {view.normal && (
          <span
            className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] text-mute"
            title={`${view.normal.source} normals`}
          >
            <Thermo lo={view.normal.lo} hi={view.normal.hi} />
            <b className="num font-semibold text-ink">
              {fmtDeg(view.normal.lo)} / {fmtDeg(view.normal.hi)}
            </b>
            {view.snowChance != null && (
              <span>❄ {Math.round(view.snowChance * 100)}%</span>
            )}
            <span>{t("typical")}</span>
          </span>
        )}
      </header>
      {day.title && <p className="mt-0.5 text-[14px] text-mute">{day.title}</p>}

      {plans.length > 1 && (
        <div
          role="tablist"
          aria-label={t("day", { n })}
          className="mt-3 flex flex-wrap gap-1.5"
        >
          {plans.map((p, k) => (
            <button
              key={p.plan.id}
              role="tab"
              type="button"
              aria-selected={k === planIdx}
              onClick={() => setPlanIdx(k)}
              className={cn(
                "rounded-full border px-3 py-1 text-[13px] font-semibold",
                k === planIdx
                  ? "border-transparent text-white"
                  : "border-line text-mute hover:border-ink/40",
              )}
              style={k === planIdx ? { background: colour } : undefined}
            >
              {t("plan", { label: p.plan.label })}
              {p.plan.title ? `: ${p.plan.title}` : ""}
            </button>
          ))}
          <button
            type="button"
            onClick={() => togglePlan(current.plan.id, !hidden)}
            aria-pressed={hidden}
            className="ml-auto inline-flex items-center gap-1 text-[12.5px] text-mute hover:text-ink"
          >
            {hidden ? (
              <EyeOff className="size-3.5" />
            ) : (
              <Eye className="size-3.5" />
            )}
            {hidden
              ? t("planHidden")
              : t("plan", { label: current.plan.label })}
          </button>
        </div>
      )}

      {sun && date && (
        <SkyRibbon
          id={current.plan.id}
          sun={sun}
          date={date}
          colour={colour}
          items={current.items}
          labels={current.labels}
          city={city}
          holiday={!!view.holiday}
        />
      )}

      {current.items.length === 0 ? (
        <p className="mt-3 text-[14px] text-mute">{t("noStops")}</p>
      ) : (
        <ol className="mt-2 grid">
          {current.items.map((it) => {
            const leg = legs?.get(it.id);
            const next = leg && byId.get(leg.toId);
            return [
              <ItemRow
                key={it.id}
                item={it}
                label={current.labels.get(it.id)}
                colour={colour}
                currency={currency}
                closed={closedOn(it, date)}
              />,
              leg &&
              next &&
              it.lat != null &&
              it.lng != null &&
              next.lat != null &&
              next.lng != null ? (
                <LegRow
                  key={`${it.id}-leg`}
                  leg={leg}
                  from={{ name: it.name, lat: it.lat, lng: it.lng }}
                  to={{ name: next.name, lat: next.lat, lng: next.lng }}
                  directions={directions}
                  currency={currency}
                />
              ) : null,
            ];
          })}
        </ol>
      )}
      {editable && (
        <AddPlace
          key={current.plan.id}
          tripId={tripId}
          target={{ dayPlanId: current.plan.id }}
          targetLabel={plans.length > 1 ? `${t("day", { n })}, ${t("plan", { label: current.plan.label })}` : t("day", { n })}
          bias={firstPoint ?? bias}
        />
      )}
    </section>
  );
}
