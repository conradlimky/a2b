"use client";
/**
 * Trip Log tab (D64): Flights (every booking that isn't lodging), then Lodging, then every place
 * of interest on the itinerary, once each, grouped by category, by day, or A–Z.
 */
import { BedDouble, ChevronRight, Mail, Plane, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";
import { Segmented } from "@/components/form";
import { Button } from "@/components/ui/button";
import { SnowCap } from "@/design/SnowCap";
import { byStart } from "@/domain/reservations";
import { groupLog, logEntries, type LogSort } from "@/domain/trip-log";
import type { Reservation } from "@/domain/types";
import { ExpenseLink } from "@/features/budget/ExpenseLink";
import type { TripView } from "@/features/planner/derive";
import { canEdit, useRole } from "@/features/planner/role";
import { usePlannerUi } from "@/features/planner/ui-store";
import { addDays } from "@/lib/time";
import { BookingCard } from "./BookingCard";
import { BookingForm, type FormState } from "./BookingForm";
import { EmailImport } from "./EmailImport";
import { newDraft, toDraft } from "./draft";
import { PlaceRow } from "./PlaceRow";

function Section({ id, title, icon, action, children }: { id: string; title: string; icon: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <div className="mb-2 flex items-center gap-3">
        <h2 id={id} className="a2b-title flex flex-1 items-center gap-2 text-[19px]">
          {icon}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function TripLog({ view }: { view: TripView }) {
  const t = useTranslations("triplog");
  const b = view.bundle;
  const editable = canEdit(useRole(b));
  const [form, setForm] = useState<FormState | null>(null);
  const [sort, setSort] = useState<LogSort>("category");
  const [importing, setImporting] = useState(false);
  const { places, leftOut } = useMemo(() => logEntries(b), [b]);
  const bookings = byStart(b.reservations, b.trip.timezone);
  const flights = bookings.filter((r) => r.type !== "lodging");
  const stays = bookings.filter((r) => r.type === "lodging");

  const jump = (itemId: string) => {
    const it = b.items.find((i) => i.id === itemId);
    const plan = it && b.plans.find((p) => p.id === it.dayPlanId);
    if (!plan) return;
    const ui = usePlannerUi.getState();
    ui.setItineraryView("list");
    ui.showPlan(plan.dayId, plan.id);
    ui.setTab("itinerary");
    ui.select(itemId);
    ui.focusDay(plan.dayId);
    const scroll = (tries: number) => {
      const el = document.querySelector<HTMLElement>(`[data-item="${itemId}"]`);
      if (el) {
        el.scrollIntoView({ block: "center" });
        el.querySelector<HTMLElement>("button[data-name]")?.focus({ preventScroll: true });
      } else if (tries) requestAnimationFrame(() => scroll(tries - 1));
    };
    requestAnimationFrame(() => scroll(20));
  };
  const addDetails = (itemId: string) => {
    const it = b.items.find((i) => i.id === itemId)!;
    const day = b.days.find((d) => b.plans.some((p) => p.id === it.dayPlanId && p.dayId === d.id));
    setForm({ reservation: null, fromItem: it, draft: newDraft(b, it, day?.date ?? null) });
  };
  const add = (type: "flight" | "lodging") => {
    const draft = newDraft(b, null, b.trip.startDate);
    setForm({
      reservation: null,
      fromItem: null,
      draft: type === "lodging" ? { ...draft, type, endDate: draft.startDate ? addDays(draft.startDate, 1) : "" } : draft,
    });
  };
  const card = (r: Reservation) => (
    <BookingCard
      key={r.id}
      r={r}
      tripTz={b.trip.timezone}
      currency={b.trip.currency}
      files={b.attachments.filter((a) => a.reservationId === r.id)}
      editable={editable}
      extra={editable ? <ExpenseLink bundle={b} reservationId={r.id} /> : undefined}
      onEdit={() => setForm({ reservation: r, fromItem: null, draft: toDraft(r, b.items.some((i) => i.reservationId === r.id), b.trip.timezone) })}
    />
  );
  const empty = (text: string) => <p className="rounded-xl border border-dashed border-line p-4 text-center text-mute">{text}</p>;
  const groupTitle = (key: string) =>
    key === "all" ? t("allPlaces") : key.startsWith("day:") ? t("dayGroup", { n: Number(key.slice(4)) }) : t(`groups.${key}`);

  return (
    <div className="grid gap-7 px-[max(3vw,14px)] pt-5 pb-24">
      <Section id="flights-h" title={t("flights")} icon={<Plane aria-hidden className="size-5 text-violet" />}
        action={editable && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setImporting(true)}><Mail aria-hidden /> {t("email.open")}</Button>
            <Button onClick={() => add("flight")}><Plus aria-hidden /> {t("addFlight")}</Button>
          </div>
        )}>
        {flights.length ? <ul className="grid gap-2.5">{flights.map(card)}</ul> : empty(t("noFlights"))}
      </Section>

      <Section id="lodging-h" title={t("lodging")} icon={<BedDouble aria-hidden className="size-5 text-violet" />}
        action={editable && <Button variant="outline" onClick={() => add("lodging")}><Plus aria-hidden /> {t("addLodging")}</Button>}>
        {stays.length ? <ul className="grid gap-2.5">{stays.map(card)}</ul> : empty(t("noLodging"))}
      </Section>

      <section aria-labelledby="places-h" className="relative rounded-xl border border-line bg-surface p-4">
        <SnowCap seed="places" />
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="places-h" className="a2b-title flex-1 text-[19px]">
            {t("places")} <span className="num text-[14px] font-semibold text-mute" data-places-count>{t("placesCount", { n: places.length })}</span>
          </h2>
          <Segmented label={t("sortBy")} value={sort} onChange={setSort}
            options={(["category", "day", "name"] as const).map((k) => ({ value: k, label: t(`sort.${k}`) }))} />
        </div>
        {places.length === 0 && <p className="mt-2 text-mute">{t("noPlaces")}</p>}
        {groupLog(places, sort).map((g) => (
          <div key={g.key} className="mt-4" data-log-group={g.key}>
            <h3 className="text-[13px] font-bold tracking-wide text-mute uppercase">{groupTitle(g.key)}</h3>
            <ul className="grid divide-y divide-line">
              {g.entries.map((e) => (
                <PlaceRow key={e.key + e.itemIds[0]} e={e} view={view} editable={editable} onJump={jump} onAddDetails={addDetails} />
              ))}
            </ul>
          </div>
        ))}
        {leftOut.length > 0 && (
          <details className="group mt-5 rounded-lg border border-line" data-left-out>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 font-semibold">
              <ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
              {t("leftOut")} <span className="num text-mute">{leftOut.length}</span>
            </summary>
            <p className="px-3 text-[13px] text-mute">{t("leftOutHint")}</p>
            <ul className="grid divide-y divide-line px-3">
              {leftOut.map((e) => (
                <PlaceRow key={e.key + e.itemIds[0]} e={e} view={view} editable={editable} onJump={jump} onAddDetails={addDetails} />
              ))}
            </ul>
          </details>
        )}
      </section>
      <BookingForm bundle={b} state={form} onClose={() => setForm(null)} />
      {editable && <EmailImport bundle={b} open={importing} onClose={() => setImporting(false)} />}
    </div>
  );
}
