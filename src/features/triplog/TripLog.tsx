"use client";
/** Trip Log tab: what's still to book, then every booking in time order with its files. */
import { ExpenseLink } from "@/features/budget/ExpenseLink";
import { Check, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SnowCap } from "@/design/SnowCap";
import { useUpdateItem } from "@/data/hooks";
import { byStart } from "@/domain/reservations";
import type { Item } from "@/domain/types";
import type { TripView } from "@/features/planner/derive";
import { canEdit, useRole } from "@/features/planner/role";
import { usePlannerUi } from "@/features/planner/ui-store";
import { BookingCard } from "./BookingCard";
import { BookingForm, type FormState } from "./BookingForm";
import { newDraft, toDraft } from "./draft";

interface Todo {
  item: Item;
  where: string;
  date: string | null;
}

function todos(view: TripView, t: (k: string, v?: Record<string, string | number>) => string): Todo[] {
  const out: Todo[] = [];
  for (const d of view.days)
    for (const p of d.plans)
      for (const item of p.items)
        if (item.bookingStatus === "todo")
          out.push({ item, date: d.date, where: p.plan.isPrimary ? t("onDay", { n: d.n }) : `${t("onDay", { n: d.n })} · ${p.plan.label}` });
  for (const l of view.lists)
    for (const item of l.items) if (item.bookingStatus === "todo") out.push({ item, date: null, where: l.list.title });
  return out;
}

export function TripLog({ view }: { view: TripView }) {
  const t = useTranslations("triplog");
  const b = view.bundle;
  const editable = canEdit(useRole(b));
  const update = useUpdateItem(b.trip.id);
  const openDetails = usePlannerUi((s) => s.openDetails);
  const [form, setForm] = useState<FormState | null>(null);
  const list = todos(view, t);
  const bookings = byStart(b.reservations, b.trip.timezone);

  return (
    <div className="grid gap-6 px-[max(3vw,14px)] pt-5 pb-24">
      <section aria-labelledby="tobook-h" className="relative rounded-xl border border-line bg-surface p-4">
        <SnowCap seed="tobook" />
        <h2 id="tobook-h" className="a2b-title text-[19px]">
          {t("toBook")}
        </h2>
        <p className="text-[13.5px] text-mute">{list.length ? t("toBookCount", { n: list.length }) : t("toBookDone")}</p>
        {list.length > 0 && (
          <ul aria-label={t("toBook")} className="mt-2 grid divide-y divide-line">
            {list.map(({ item, where, date }) => (
              <li key={item.id} data-todo={item.id} className="flex min-h-12 items-center gap-2 py-1.5">
                <button type="button" onClick={() => openDetails(item.id)} aria-haspopup="dialog"
                  className="min-w-0 flex-1 text-left">
                  <span className="block truncate font-semibold hover:underline">{item.name}</span>
                  <span className="text-[13px] text-mute">{where}</span>
                </button>
                {editable && (
                  <>
                    <Button variant="outline" size="sm" className="h-9" aria-label={t("addBookingFor", { name: item.name })}
                      onClick={() => setForm({ reservation: null, fromItem: item, draft: newDraft(b, item, date) })}>
                      {t("addDetails")}
                    </Button>
                    <Button variant="ghost" size="sm" className="h-9" aria-label={t("markBookedFor", { name: item.name })}
                      onClick={() => update.mutate({ id: item.id, patch: { bookingStatus: "booked" } },
                        { onSuccess: () => toast.success(t("markedBooked", { name: item.name })), onError: (e) => toast.error(e.message) })}>
                      <Check aria-hidden /> {t("markBooked")}
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="bookings-h">
        <div className="mb-2 flex items-center gap-3">
          <h2 id="bookings-h" className="a2b-title flex-1 text-[19px]">
            {t("bookings")}
          </h2>
          {editable && (
            <Button onClick={() => setForm({ reservation: null, fromItem: null, draft: newDraft(b, null, b.trip.startDate) })}>
              <Plus aria-hidden /> {t("add")}
            </Button>
          )}
        </div>
        {bookings.length ? (
          <ul className="grid gap-2.5">
            {bookings.map((r) => (
              <BookingCard
                key={r.id}
                r={r}
                tripTz={b.trip.timezone}
                currency={b.trip.currency}
                files={b.attachments.filter((a) => a.reservationId === r.id)}
                editable={editable}
                extra={editable ? <ExpenseLink bundle={b} reservationId={r.id} /> : undefined}
                onEdit={() => setForm({
                  reservation: r,
                  fromItem: null,
                  draft: toDraft(r, b.items.some((i) => i.reservationId === r.id), b.trip.timezone),
                })}
              />
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-line p-6 text-center text-mute">{t("empty")}</p>
        )}
      </section>
      <BookingForm bundle={b} state={form} onClose={() => setForm(null)} />
    </div>
  );
}
