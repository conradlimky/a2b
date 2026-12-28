"use client";
/** One place in the Trip Log index (D64): name (jumps to the stop), visits, cost, booking state, notes, category. */
import { RichText } from "@/components/RichText";
import { Check, Ticket, TicketCheck, TicketX } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { NativeSelect } from "@/components/form";
import { Button } from "@/components/ui/button";
import { useUpdateItem } from "@/data/hooks";
import { useUpdateItems } from "@/data/planner-hooks";
import { LEFT_OUT, LOG_KINDS, type LogEntry } from "@/domain/trip-log";
import type { ItemKind } from "@/domain/types";
import { Money } from "@/features/budget/MoneyText";
import type { TripView } from "@/features/planner/derive";
import { clockText } from "@/lib/display";
import { fmtDay } from "@/lib/format";
import { cn } from "@/lib/utils";

const BOOKING_ICON = { booked: TicketCheck, todo: Ticket, none: TicketX } as const;

interface Props {
  e: LogEntry;
  view: TripView;
  editable: boolean;
  onJump: (itemId: string) => void;
  onAddDetails: (itemId: string) => void;
}

export function PlaceRow({ e, view, editable, onJump, onAddDetails }: Props) {
  const t = useTranslations("triplog");
  const tk = useTranslations("kinds");
  const b = view.bundle;
  const setKinds = useUpdateItems(b.trip.id);
  const update = useUpdateItem(b.trip.id);
  const Icon = BOOKING_ICON[e.booking];
  const first = b.items.find((i) => i.id === e.itemIds[0]);
  return (
    <li data-log-place={e.name} className="flex flex-wrap items-start gap-x-3 gap-y-1.5 py-2.5">
      <div className="min-w-40 flex-1 sm:min-w-[14rem]">
        <button type="button" onClick={() => onJump(e.itemIds[0])} aria-label={t("jumpTo", { name: e.name })}
          className="max-w-full text-left text-[15px] font-semibold hover:underline focus-visible:underline">
          {e.name}
        </button>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-mute">
          {e.visits.map((v) => {
            const colour = view.days[v.day - 1]?.colour;
            return (
              <span key={`${v.dayId}${v.plan}${v.time}`} data-visit={v.day} className="num inline-flex items-center gap-1 rounded-full border-2 border-line px-2 py-0.5">
                <i aria-hidden className="size-2 rounded-full" style={{ background: colour }} />
                {v.plan ? t("visitPlan", { n: v.day, plan: v.plan }) : t("visit", { n: v.day })}
                {v.date && <span>{fmtDay(v.date).split(" ").slice(1).join(" ")}</span>}
                {v.time && <span>{clockText(v.time)}</span>}
              </span>
            );
          })}
          {e.hours && <span>{e.hours}</span>}
        </div>
        {e.notes.map((n) => (
          <div key={n} className="mt-1 grid gap-1 text-[13.5px]"><RichText text={n} /></div>
        ))}
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2 max-sm:flex-col max-sm:items-end">
        {e.cost > 0 && <Money amount={e.cost} currency={b.trip.currency} className="font-semibold" />}
        <span data-booking-state={e.booking}
          className={cn(e.booking === "none" ? "sr-only" : "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12.5px] font-semibold",
            e.booking === "todo" ? "bg-warnbg text-warn" : e.booking === "booked" ? "bg-sunk text-violet" : "")}>
          <Icon aria-hidden className="size-3.5" />
          {t(`booking.${e.booking}`)}
        </span>
        {editable && e.booking === "todo" && first && (
          <>
            <Button variant="outline" size="sm" className="h-9" onClick={() => onAddDetails(first.id)}>
              {t("addDetails")}<span className="sr-only"> {t("forName", { name: e.name })}</span>
            </Button>
            <Button variant="ghost" size="sm" className="h-9"
              onClick={() => setKinds.mutate(e.itemIds.map((id) => ({ id, patch: { bookingStatus: "booked" } })),
                { onSuccess: () => toast.success(t("markedBooked", { name: e.name })), onError: (err) => toast.error(err.message) })}>
              <Check aria-hidden /> {t("markBooked")}<span className="sr-only"> {t("forName", { name: e.name })}</span>
            </Button>
          </>
        )}
        {editable && (
          <NativeSelect aria-label={t("categoryFor", { name: e.name })} value={e.kind} className="h-9 w-auto text-[13px] max-sm:w-28"
            onChange={(ev) => {
              const kind = ev.target.value as ItemKind;
              const us = e.itemIds.map((id) => ({ id, patch: { kind } }));
              const onError = (err: Error) => toast.error(err.message);
              if (us.length === 1) update.mutate(us[0], { onError });
              else setKinds.mutate(us, { onError });
            }}>
            {LOG_KINDS.map((k) => <option key={k} value={k}>{tk(k)}</option>)}
            {LEFT_OUT.map((k) => <option key={k} value={k}>{t("hide", { kind: tk(k) })}</option>)}
          </NativeSelect>
        )}
      </div>
    </li>
  );
}
