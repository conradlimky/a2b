"use client";
/** One day of the journal: the entry and photos, then stops ticked off as visited and the route taken. */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateItem } from "@/data/hooks";
import { useSaveEntry } from "@/data/journal-hooks";
import { actualRoute, MAX_ENTRY_CHARS, plannedRoute, type Journal } from "@/domain/journal";
import type { DayView, TripView } from "@/features/planner/derive";
import { StopBadge } from "@/features/planner/ItemRow";
import { Photos } from "./Photos";
import { RouteSketch } from "./RouteSketch";
import { clockText } from "@/lib/display";

function Entry({ tripId, dayId, body, canEdit, label }: { tripId: string; dayId: string; body: string; canEdit: boolean; label: string }) {
  const t = useTranslations("journal.entry");
  const save = useSaveEntry(tripId);
  const [draft, setDraft] = useState<string | null>(null);
  if (!canEdit) return body ? <p className="whitespace-pre-wrap">{body}</p> : <p className="text-mute">{t("emptyViewer")}</p>;
  const value = draft ?? body;
  const commit = () => {
    if (draft === null || draft === body) return setDraft(null);
    save.mutate({ dayId, body: draft }, { onSuccess: () => setDraft(null), onError: (e) => toast.error(e.message) });
  };
  return (
    <div className="grid gap-1">
      <label htmlFor={`entry-${dayId}`} className="font-semibold">{label}</label>
      <Textarea id={`entry-${dayId}`} rows={5} maxLength={MAX_ENTRY_CHARS} value={value} placeholder={t("placeholder")}
        onChange={(e) => setDraft(e.target.value)} onBlur={commit} />
      <p className="text-[13px] text-mute" aria-live="polite">{save.isPending ? t("saving") : draft !== null && draft !== body ? t("unsaved") : body ? t("saved") : ""}</p>
    </div>
  );
}

export function JournalDay({ view, d, journal, canEdit }: { view: TripView; d: DayView; journal: Journal; canEdit: boolean }) {
  const t = useTranslations("journal");
  const tripId = view.bundle.trip.id;
  const update = useUpdateItem(tripId);
  const stops = d.plans.flatMap((p) => p.items.map((i) => ({ i, label: p.labels.get(i.id) ?? "" })));
  const dayName = t("dayN", { n: d.n });
  return (
    <div className="grid gap-5" data-journal-day={d.n}>
      <Entry tripId={tripId} dayId={d.day.id} body={journal.entries.find((e) => e.dayId === d.day.id)?.body ?? ""} canEdit={canEdit} label={t("entry.label", { day: dayName })} key={d.day.id} />
      <section aria-label={t("photos.title")} className="grid gap-2">
        <h3 className="font-semibold">{t("photos.title")}</h3>
        <Photos tripId={tripId} dayId={d.day.id} photos={journal.photos.filter((p) => p.dayId === d.day.id)} canEdit={canEdit} dayName={dayName}
          days={view.days.map((x) => ({ id: x.day.id, date: x.date, items: x.plans.flatMap((p) => p.items) }))}
          stops={d.plans.flatMap((p) => p.items).filter((i) => i.type === "place")}
          nameOf={(id) => t("dayN", { n: view.days.find((x) => x.day.id === id)?.n ?? 0 })} />
      </section>
      <section aria-labelledby={`visited-${d.day.id}`} className="grid gap-2">
        <h3 id={`visited-${d.day.id}`} className="font-semibold">{t("visited.title")}</h3>
        {stops.length === 0 ? (
          <p className="text-mute">{t("visited.none")}</p>
        ) : (
          <ul className="grid gap-0.5">
            {stops.map(({ i, label }) => (
              <li key={i.id}>
                <label className="flex min-h-11 items-center gap-3 rounded px-1 hover:bg-sunk">
                  <input key={String(i.visited)} type="checkbox" defaultChecked={i.visited} disabled={!canEdit} className="size-5 accent-[var(--action)]"
                    onChange={(e) => update.mutate({ id: i.id, patch: { visited: e.target.checked } })} />
                  <span className="grid w-7 shrink-0 place-items-center">{label && <StopBadge label={label} colour={d.colour} />}</span>
                  <span className="min-w-0 flex-1 truncate">{i.name}</span>
                  {i.startTime && <span className="num text-[13px] text-mute">{clockText(i.startTime)}</span>}
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>
      <RouteSketch planned={plannedRoute(view.bundle, d.day.id)} route={actualRoute(view.bundle, d.day.id)} colour={d.colour} />
    </div>
  );
}
