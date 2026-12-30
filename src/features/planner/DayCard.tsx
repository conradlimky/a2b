"use client";
import { FreeTime } from "./FreeTime";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { NameInput, RenameButton } from "@/components/Rename";
import { useUpdateDay } from "@/data/planner-hooks";
import { cityPackAt, fareCurrency, type CityPack } from "@/city-packs";
import { DayWeatherChip } from "@/features/conditions/DayWeatherChip";
import { AddPlace } from "@/features/places/AddPlace";
import { DayGraph } from "@/features/graph/DayGraph";
import { eventsOn, spots } from "@/domain/traffic";
import { clock, clockText, fmtKm } from "@/lib/display";
import { fmtDay } from "@/lib/format";
import { Money } from "@/features/budget/MoneyText";
import type { LatLng } from "@/lib/geo";
import { fmtDuration } from "@/lib/time";
import { BedDouble } from "lucide-react";
import { cn } from "@/lib/utils";
import { DayColour } from "./DayColour";
import type { DayView } from "./derive";
import { useDropTarget, usePlannerView } from "./dnd";
import { ItemRow } from "./ItemRow";
import { LegRow } from "./Leg";
import { useLegs } from "./legs";
import { dayMapApp, mapAppAt } from "./map-app";
import { PlanBar, PlanMenu } from "./PlanBar";
import { DayRouteLinks } from "@/features/export/DayRouteLinks";
import { dayTotals } from "./totals";
import { usePlannerUi } from "./ui-store";
import { OptimiseButton } from "./Optimise";
import { useWarnings, WarningChips } from "./Warnings";

interface Props {
  view: DayView;
  city: CityPack | null;
  currency: string;
  tripId: string;
  editable: boolean;
  bias: LatLng | null;
}

const located = (i: { lat: number | null; lng: number | null; type: string }) => i.type === "place" && i.lat != null && i.lng != null;

export function DayCard({ view, city, currency, tripId, editable, bias }: Props) {
  const t = useTranslations("planner");
  const { day, n, date, colour, plans } = view;
  const update = useUpdateDay(tripId);
  const [naming, setNaming] = useState(false);
  const activeId = usePlannerUi((s) => s.activePlan[day.id]);
  const current = plans.find((p) => p.plan.id === activeId) ?? plans[0];
  const { focusDay } = usePlannerUi.getState();
  const target = { dayPlanId: current.plan.id };
  const legs = useLegs(current.plan.id, current.items).data;
  const stops = current.items.filter(located);
  const crowds = eventsOn(city, date, spots(stops)).filter((e) => e.date === date);
  const { trip } = usePlannerView().view.bundle;
  // each leg is in the city it starts from (D127): its fare table, rush hours, events and map app
  const legCity = (from: LatLng) => cityPackAt(from) ?? city;
  const nextStop = new Map(stops.slice(0, -1).map((s, k) => [s.id, stops[k + 1]]));
  const warnings = useWarnings(view, current.items, legs, city);
  const fares = fareCurrency(current.items) ?? currency;
  // fares in another city's money (a day that crosses a border) are left out of the day's sum
  const totals = dayTotals(current.items, legs?.values() ?? [], currency, (l) => {
    const from = stops.find((s) => s.id === l.fromId);
    return !from || (legCity({ lat: from.lat!, lng: from.lng! })?.currency ?? fares) === fares;
  });
  const planLabel = plans.length > 1 ? `${t("day", { n })}, ${t("plan", { label: current.plan.label })}` : t("day", { n });
  const first = stops[0];
  const firstPoint = first ? { lat: first.lat!, lng: first.lng! } : null;
  return (
    <DropSection dayId={day.id} target={target} editable={editable}>
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <DayColour tripId={tripId} day={day} n={n} colour={colour} editable={editable} />
        <button type="button" onClick={() => focusDay(day.id)} className="text-left outline-none focus-visible:underline">
          <h3 id={`dayh-${day.id}`} className="a2b-title text-[19px]">
            {t("day", { n })}
            {date && <span className="ml-2 font-semibold tracking-normal text-mute">{fmtDay(date)}</span>}
          </h3>
        </button>
        {view.holiday && (
          <span className="rounded bg-sunk px-1.5 text-[12px] font-semibold text-violet">{view.holiday}</span>
        )}
        {crowds.map((e) => (
          <span key={e.title} data-day-event title={e.detail} className="num rounded bg-[var(--event-fill)] px-1.5 text-[12px] font-semibold text-[#0b1220]">
            {t("eventChip", { label: e.short, from: clock(e.from), to: clock(e.to) })}
          </span>
        ))}
        <span className="ml-auto flex items-center gap-1.5">
          <DayWeatherChip view={view} />
          {editable && plans.length < 2 && <PlanMenu tripId={tripId} view={view} current={current} onRename={() => {}} onNameDay={() => setNaming(true)} />}
        </span>
      </header>
      {naming ? (
        <NameInput
          name={day.title}
          label={t("dayName", { n })}
          placeholder={t("dayNameHint")}
          max={80}
          clearable
          onSave={(title) => update.mutate({ id: day.id, patch: { title } }, { onError: (e) => toast.error(e.message) })}
          onClose={() => setNaming(false)}
          className="mt-1.5"
        />
      ) : (
        day.title && (
          <p className="mt-0.5 flex items-center gap-1 text-[14px] text-mute">
            <span className="min-w-0 [overflow-wrap:anywhere]">{day.title}</span>
            {editable && <RenameButton name={day.title} onClick={() => setNaming(true)} className="-my-1 size-8 shrink-0 print:hidden" />}
          </p>
        )
      )}
      <Stays view={view} />

      <PlanBar tripId={tripId} view={view} current={current} editable={editable} onNameDay={() => setNaming(true)} />

      {(view.date || current.items.length > 0) && <DayGraph day={view} plan={current} legs={legs} city={city} place="card" />}

      <SortableContext items={current.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        {current.items.length === 0 ? (
          <p className="mt-3 rounded-2xl border-2 border-dashed border-line p-3 text-[14px] text-mute">
            {editable ? t("dropHere") : t("noStops")}
          </p>
        ) : (
          <ol className="mt-2 grid">
            {current.items.map((it, k) => {
              const next = nextStop.get(it.id);
              const here = next ? legCity({ lat: it.lat!, lng: it.lng! }) : null;
              return [
                <ItemRow
                  key={it.id}
                  item={it}
                  label={current.labels.get(it.id)}
                  colour={colour}
                  currency={currency}
                  warnings={warnings.byItem.get(it.id)}
                  target={target}
                  index={k}
                  count={current.items.length}
                  editable={editable}
                />,
                next ? (
                  <LegRow
                    key={`${it.id}-leg`}
                    tripId={tripId}
                    fromId={it.id}
                    mode={it.travelModeToNext}
                    leg={legs?.get(it.id)}
                    from={{ name: it.name, lat: it.lat!, lng: it.lng! }}
                    to={{ name: next.name, lat: next.lat!, lng: next.lng! }}
                    city={here}
                    app={mapAppAt(trip, it, view)}
                    date={date}
                    currency={here?.currency ?? fares}
                    editable={editable}
                  />
                ) : null,
              ];
            })}
          </ol>
        )}
      </SortableContext>
      {editable && <FreeTime day={view} plan={current} />}
      <DayRouteLinks plan={current} app={dayMapApp(trip, view, current.items)} />

      {editable && (
        <div className="mt-2 flex justify-end print:hidden">
          <OptimiseButton tripId={tripId} view={view} plan={current} label={planLabel} />
        </div>
      )}
      {totals.stops > 0 && (
        <p className="num mt-2 flex flex-wrap gap-x-3 border-t border-line pt-2 text-[12.5px] text-mute">
          <span>
            <span className="sr-only">{t("totals.label")}: </span>
            {t("totals.stops", { count: totals.stops })}
          </span>
          {totals.travelSeconds > 0 && (
            <span>
              {t("totals.travel", { time: fmtDuration(Math.round(totals.travelSeconds / 60)), distance: fmtKm(totals.meters) })}
            </span>
          )}
          {totals.fares > 0 && <span>{t.rich("totals.fares", { amount: () => <Money amount={totals.fares} currency={fares} /> })}</span>}
          {totals.costs > 0 && <span>{t.rich("totals.costs", { amount: () => <Money amount={totals.costs} currency={currency} /> })}</span>}
          <WarningChips warnings={warnings.day} />
        </p>
      )}

      {editable && (
        <div className="print:hidden">
          <AddPlace
            key={current.plan.id}
            tripId={tripId}
            target={target}
            targetLabel={planLabel}
            bias={firstPoint ?? bias}
          />
        </div>
      )}
    </DropSection>
  );
}

/**
 * The day's drop target. dnd-kit re-renders every `useDroppable` user on each pointer move, so
 * only this shell subscribes; the card's content comes in as `children` and is skipped (M12).
 */
function DropSection({ dayId, target, editable, children }: { dayId: string; target: { dayPlanId: string }; editable: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDropTarget(target, !editable);
  return (
    <section
      ref={setNodeRef}
      id={`day-${dayId}`}
      aria-labelledby={`dayh-${dayId}`}
      className={cn(
        "relative mt-7 scroll-mt-28 panel-flat p-3.5 transition-shadow sm:p-4",
        isOver && "ring-2 ring-action",
      )}
    >
      {children}
    </section>
  );
}

/** Where everyone sleeps tonight (night n of m, or check-in), and any check-out this morning. */
function Stays({ view }: { view: DayView }) {
  const t = useTranslations("triplog.stay");
  const { sleeping, checkOut } = view.stays;
  if (!sleeping.length && !checkOut.length) return null;
  const hm = (wall: string | null) => clockText(wall?.slice(11, 16));
  return (
    <ul aria-label={t("label")} data-stays className="mt-1.5 grid gap-0.5 text-[13px]">
      {checkOut.map((r) => (
        <li key={`out-${r.id}`} className="flex items-center gap-1.5 text-mute">
          <BedDouble aria-hidden className="size-3.5 text-violet" />
          <span className="font-semibold text-ink">{r.title}</span>
          <span className="num shrink-0">{hm(r.endAt) ? t("checkOutAt", { time: hm(r.endAt) }) : t("checkOutAt", { time: "" }).trim()}</span>
        </li>
      ))}
      {sleeping.map((s) => (
        <li key={s.reservation.id} className="flex items-center gap-1.5 text-mute">
          <BedDouble aria-hidden className="size-3.5 text-violet" />
          <span className="font-semibold text-ink">{s.reservation.title}</span>
          <span className="num shrink-0">
            {s.checkIn && hm(s.reservation.startAt) ? `${t("checkInAt", { time: hm(s.reservation.startAt) })} · ` : ""}
            {t("night", { night: s.night, of: s.of })}
          </span>
        </li>
      ))}
    </ul>
  );
}
