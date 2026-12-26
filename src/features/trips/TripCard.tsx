"use client";
/** One trip on the belt: its suitcase stands in the space above, its details hang below. */
import { HardDriveDownload } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { caseColour } from "@/design/places";
import type { TripSummary } from "@/domain/types";
import { fmtDateRange } from "@/lib/format";
import { TripMenu } from "./TripMenu";

export function TripCard({ trip, savedAt, plain, onOpen, onHover }: {
  trip: TripSummary;
  savedAt?: number;
  /** no 3D: show a flat case instead */
  plain: boolean;
  /** opens the trip with its case; false = let the link do it */
  onOpen: () => boolean;
  onHover: (on: boolean) => void;
}) {
  const t = useTranslations("home");
  const to = useTranslations("offline");
  return (
    <article className="relative flex h-full flex-col">
      {/* the case and the card both open the trip; the menu sits above the link */}
      <Link
        href={`/trips/${trip.id}`}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          if (onOpen()) e.preventDefault();
        }}
        onPointerEnter={() => onHover(true)}
        onPointerLeave={() => onHover(false)}
        onFocus={() => onHover(true)}
        onBlur={() => onHover(false)}
        className="group flex min-h-0 flex-1 flex-col outline-none"
      >
        <span aria-hidden className="grid min-h-0 flex-1 place-items-end justify-center pb-6">
          {plain && <span className="block h-44 w-32 rounded-[22px] border-[3px] border-edge" style={{ background: caseColour(trip.id) }} />}
        </span>
        <span data-foot className="panel relative block p-4 pr-13 transition-colors group-hover:bg-pop group-hover:text-pop-ink group-focus-visible:bg-pop group-focus-visible:text-pop-ink group-focus-visible:ring-4 group-focus-visible:ring-action">
          <i aria-hidden className="absolute -top-[11px] left-1/2 size-[19px] -translate-x-1/2 rotate-45 border-t-[2.5px] border-l-[2.5px] border-edge bg-inherit" />
          <h3 className="a2b-title text-[22px] leading-[1.1] text-balance">{trip.title}</h3>
          <span className="mt-1 block truncate text-[14px]">{trip.destinationLabel}</span>
          <span className="num mt-1.5 flex flex-wrap gap-x-3 text-[14px]">
            <b className="font-bold">{trip.startDate ? fmtDateRange(trip.startDate, trip.endDate) : t("undated")}</b>
            <span>{t("days", { count: trip.numDays })}</span>
            <span>{t("stops", { count: trip.stopCount })}</span>
            <span>{t("people", { count: trip.memberCount })}</span>
          </span>
          {savedAt != null && (
            <span className="mt-1 inline-flex items-center gap-1 text-[12.5px]" data-on-device>
              <HardDriveDownload aria-hidden className="size-3.5" /> {to("savedOffline")}
            </span>
          )}
        </span>
      </Link>
      {/* as tall as the card, so its button sits in the card's corner */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 [&>*]:pointer-events-auto" data-card-corner>
        <TripMenu trip={trip} />
      </div>
    </article>
  );
}
