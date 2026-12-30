"use client";
import { useQuery } from "@tanstack/react-query";
import { Navigation, Star, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Field, NativeSelect, TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useDeleteItem, useMoveItem, useUpdateItem } from "@/data/hooks";
import type { Item, ItemKind } from "@/domain/types";
import type { TripView } from "@/features/planner/derive";
import { mapAppAt } from "@/features/planner/map-app";
import { canEdit, useReadOnly, useRole } from "@/features/planner/role";
import { Comments } from "@/features/collab/Comments";
import { StopNotes } from "@/features/collab/StopNotes";
import { ExpenseLink } from "@/features/budget/ExpenseLink";
import { Money } from "@/features/budget/MoneyText";
import { moveTargets } from "@/features/planner/targets";
import { usePlannerUi, takeDetailsOpener } from "@/features/planner/ui-store";
import { StopLinks } from "./StopLinks";
import { TimeFields } from "./TimeFields";
import { KIND_COLOUR } from "@/lib/kinds";
import { fmtDuration } from "@/lib/time";
import { providers } from "@/providers/registry";

const KINDS: ItemKind[] = ["food", "cafe", "sight", "outdoor", "activity", "event", "shop", "night", "lodging", "transit", "other"];
const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function Body({ item, view, editable }: { item: Item; view: TripView; editable: boolean }) {
  const t = useTranslations("places");
  const readOnly = useReadOnly();
  const tk = useTranslations("kinds");
  const tripId = view.bundle.trip.id;
  const update = useUpdateItem(tripId);
  const move = useMoveItem(tripId);
  const del = useDeleteItem(tripId);
  const [name, setName] = useState<string | null>(null); // only while it's being typed
  const save = (patch: Parameters<typeof update.mutate>[0]["patch"]) => update.mutate({ id: item.id, patch }, { onError: (e) => toast.error(e.message) });
  const commitName = () => {
    setName(null);
    const v = name?.trim();
    if (v && v !== item.name) save({ name: v });
  };
  const details = useQuery({
    queryKey: ["places", "details", item.placeRef],
    queryFn: () => providers().places.details(item.placeRef!),
    enabled: !!item.placeRef,
    staleTime: Infinity,
  }).data;
  const opts = moveTargets(view, (n, plan) => (plan ? t("dayPlanTarget", { n, label: plan }) : t("dayTarget", { n })));
  const current = `p:${item.dayPlanId}`;
  const located = item.lat != null && item.lng != null;
  const day = view.days.find((d) => d.plans.some((p) => p.plan.id === item.dayPlanId));
  const dir = providers().directions(mapAppAt(view.bundle.trip, item, day));
  const weekdays = t.raw("weekdays") as string[];

  return (
    <div className="grid gap-4 px-4 pb-8">
      <fieldset disabled={!editable} className="grid gap-3">
        <Field label={t("name")}>
          {(id) => <TextInput id={id} value={name ?? item.name} maxLength={200} onChange={(e) => setName(e.target.value)} onBlur={commitName} />}
        </Field>
        <Field label={t("kind")}>
          {(id) => (
            <NativeSelect id={id} value={item.kind} onChange={(e) => save({ kind: e.target.value as ItemKind })} className="w-48">
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {tk(k)}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      </fieldset>

      {(item.address || located) && (
        <div className="grid gap-0.5 text-[14px]">
          {item.address && <p>{item.address}</p>}
          {located && (
            <p className="num text-[13px] text-mute">
              {item.lat!.toFixed(5)}, {item.lng!.toFixed(5)}
              {item.approx && ` · ${t("approx")}`}
            </p>
          )}
        </div>
      )}

      {details?.rating != null && (
        <p className="inline-flex items-center gap-1 text-[14px]">
          <Star aria-hidden className="size-4 fill-current text-warn" />
          {t("rating", { rating: details.rating.toFixed(1), count: (details.ratingCount ?? 0).toLocaleString() })}
        </p>
      )}

      {(details?.openingHours || item.openingHoursText) && (
        <div className="grid gap-1">
          <h3 className="text-[13.5px] font-semibold">{t("hours")}</h3>
          {details?.openingHours ? (
            <table className="num text-[13.5px]">
              <tbody>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const ps = details.openingHours!.periods.filter((p) => p.day === d);
                  return (
                    <tr key={d}>
                      <th scope="row" className="w-12 pr-3 text-left font-medium text-mute">
                        {weekdays[d]}
                      </th>
                      <td>{ps.length ? ps.map((p) => `${hhmm(p.open)}–${hhmm(p.close)}`).join(", ") : t("closed")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="num text-[14px]">{item.openingHoursText}</p>
          )}
          {details?.visit?.hoursNote && <p className="text-[13.5px]">{details.visit.hoursNote}</p>}
        </div>
      )}

      {details?.visit && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-[14px]" data-visit>
          <dt className="font-semibold">{t("visit")}</dt>
          <dd className="num">{fmtDuration(details.visit.minutes)}</dd>
          {details.visit.cost && (
            <>
              <dt className="font-semibold">{t("adult")}</dt>
              <dd>
                {details.visit.cost.amount === 0 ? t("free") : <Money amount={details.visit.cost.amount} currency={details.visit.currency} />}
                {details.visit.cost.note && ` · ${details.visit.cost.note}`}
              </dd>
            </>
          )}
        </dl>
      )}

      <div className="flex flex-wrap gap-2">
        {located && (
          <Button asChild variant="outline" className="h-11">
            <a href={dir.placeUrl({ name: item.name, lat: item.lat!, lng: item.lng! })} target="_blank" rel="noreferrer">
              <Navigation /> {t(dir.id)}
            </a>
          </Button>
        )}
      </div>
      <StopLinks urls={item.urls} site={details?.website ?? null} editable={editable} onSave={(urls) => save({ urls })} />

      <fieldset disabled={!editable} className="grid gap-3">
        {item.dayPlanId && <TimeFields key={`${item.id}:${item.startTime}:${item.durationMinutes}`} item={item} save={save} />}
        {!item.reservationId && item.type !== "note" && (
          <Field label={t("bookingStatus")}>
            {(id) => (
              <NativeSelect id={id} value={item.bookingStatus} onChange={(e) => save({ bookingStatus: e.target.value as Item["bookingStatus"] })} className="w-48">
                {(["none", "todo", "booked"] as const).map((k) => (
                  <option key={k} value={k}>
                    {t(`bookingStatuses.${k}`)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        )}
        <StopNotes key={item.id} item={item} editable={editable} />
        <Field label={t("moveTo")}>
          {(id) => (
            <NativeSelect
              id={id}
              value={current}
              onChange={(e) => {
                const o = opts.find((x) => x.key === e.target.value);
                if (o) move.move(item.id, o.target, { onSuccess: () => toast.success(t("moved", { target: o.label })), onError: (err) => toast.error(err.message) });
              }}
            >
              {opts.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.detail ? `${o.label} · ${o.detail}` : o.label}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        {editable && <ExpenseLink bundle={view.bundle} itemId={item.id} />}
        {editable && (
          <Button
            variant="outline"
            className="h-11 w-fit text-destructive"
            onClick={() => {
              usePlannerUi.getState().openDetails(null);
              del.mutate(item.id, { onError: (e) => toast.error(e.message) });
            }}
          >
            <Trash2 /> {t("delete")}
          </Button>
        )}
      </fieldset>
      {!editable && <p className="text-[13px] text-mute">{t("readOnly")}</p>}
      {!readOnly && <Comments bundle={view.bundle} itemId={item.id} />}
    </div>
  );
}

/** Right-hand drawer with a place's details; opened from a stop, a list place or a map dot. */
export function ItemDrawer({ view }: { view: TripView }) {
  const t = useTranslations("places");
  const tk = useTranslations("kinds");
  const id = usePlannerUi((s) => s.detailsId);
  const editable = canEdit(useRole(view.bundle));
  const item = id ? view.bundle.items.find((i) => i.id === id) : undefined;
  return (
    <Sheet open={!!item} onOpenChange={(o) => !o && usePlannerUi.getState().openDetails(null)}>
      <SheetContent
        className="w-full overflow-y-auto outline-none sm:max-w-md"
        // not the name field: a phone would raise its keyboard, and a stray key would replace the name
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        // Escape in a field that's being edited leaves the field, not the drawer
        onEscapeKeyDown={(e) => (e.target as HTMLElement).closest?.("[data-own-escape]") && e.preventDefault()}
        onCloseAutoFocus={(e) => {
          const back = takeDetailsOpener();
          if (back) {
            e.preventDefault();
            back.focus();
          }
        }}
      >
        {item && (
          <>
            <SheetHeader>
              <SheetDescription className="inline-flex items-center gap-1.5">
                <i aria-hidden className="size-2.5 rounded-full" style={{ background: KIND_COLOUR[item.kind] }} />
                {tk(item.kind)}
              </SheetDescription>
              <SheetTitle className="a2b-title text-[24px]">{item.name || t("details")}</SheetTitle>
            </SheetHeader>
            {/* key: fresh form state per item */}
            <Body key={item.id} item={item} view={view} editable={editable} />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
