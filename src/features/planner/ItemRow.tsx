"use client";
import {
  Bike,
  Car,
  Footprints,
  Lock,
  MapPin,
  StickyNote,
  TrainFront,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { Item, TravelMode } from "@/domain/types";
import { textOn } from "@/lib/colour";
import { fmtDuration, fmtHM, parseHM } from "@/lib/time";
import { fmtKm, fmtMoney } from "@/lib/format";
import { KIND_COLOUR } from "@/lib/kinds";
import { cn } from "@/lib/utils";
import type { NamedPoint } from "@/providers/directions";
import { providers } from "@/providers/registry";
import type { Leg } from "./legs";
import { usePlannerUi } from "./ui-store";

/** The numbered pin, identical to the one on the map. */
export function StopBadge({
  label,
  colour,
  dim = false,
}: {
  label: string;
  colour: string;
  dim?: boolean;
}) {
  return (
    <span
      className={cn(
        "num grid h-[26px] min-w-[26px] shrink-0 place-items-center rounded-full border-2 border-white px-1 text-[12px] font-extrabold shadow-[0_1px_3px_#0005]",
        dim && "opacity-60",
      )}
      style={{ background: colour, color: textOn(colour) }}
    >
      {label}
    </span>
  );
}

interface RowProps {
  item: Item;
  label: string | undefined;
  colour: string;
  currency: string;
  closed: boolean;
}

export function ItemRow({ item, label, colour, currency, closed }: RowProps) {
  const t = useTranslations();
  const hovered = usePlannerUi((s) => s.hoveredId === item.id);
  const selected = usePlannerUi((s) => s.selectedId === item.id);
  const { hover, select } = usePlannerUi.getState();
  const start = parseHM(item.startTime);
  const isNote = item.type === "note";
  return (
    <li
      data-item={item.id}
      onMouseEnter={() => hover(item.id)}
      onMouseLeave={() => hover(null)}
      className={cn(
        "group relative flex gap-3 rounded-[10px] border border-transparent px-2 py-2 transition-colors",
        hovered && "bg-sunk",
        selected && "border-action bg-sunk",
      )}
    >
      {label ? (
        <StopBadge label={label} colour={colour} />
      ) : (
        <StickyNote
          aria-hidden
          className="mt-0.5 size-[18px] shrink-0 text-mute"
        />
      )}
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => select(selected ? null : item.id)}
          aria-pressed={selected}
          className={cn(
            "text-left leading-snug font-semibold outline-none hover:underline focus-visible:underline",
            isNote && "font-normal text-mute",
          )}
        >
          {item.name}
        </button>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px] text-mute">
          {start != null && (
            <span className="num font-medium text-ink">
              {fmtHM(start)}
              {item.durationMinutes
                ? `–${fmtHM(start + item.durationMinutes)}`
                : ""}
            </span>
          )}
          {start == null && item.durationMinutes ? (
            <span>{fmtDuration(item.durationMinutes)}</span>
          ) : null}
          {item.type === "place" && (
            <span className="inline-flex items-center gap-1">
              <i
                aria-hidden
                className="size-2 rounded-full"
                style={{ background: KIND_COLOUR[item.kind] }}
              />
              {t(`kinds.${item.kind}`)}
            </span>
          )}
          {item.cost ? (
            <span className="num">
              {fmtMoney(item.cost, item.costCurrency ?? currency)}
            </span>
          ) : null}
          {item.bookingStatus === "todo" && (
            <span className="rounded bg-warnbg px-1.5 font-semibold text-warn">
              {t("planner.toBook")}
            </span>
          )}
          {item.bookingStatus === "booked" && (
            <span className="font-semibold text-[#2b8a3e]">
              ✓ {t("planner.booked")}
            </span>
          )}
          {item.locked && (
            <Lock aria-label={t("planner.locked")} className="size-3.5" />
          )}
          {item.approx && (
            <MapPin aria-hidden className="size-3.5 opacity-60" />
          )}
          {closed && (
            <span className="font-semibold text-warn">
              {t("planner.closedThatDay")}
            </span>
          )}
        </div>
        {item.notes && !isNote && (
          <p className="mt-1 text-[13px] text-mute line-clamp-2">
            {item.notes}
          </p>
        )}
      </div>
    </li>
  );
}

const MODE_ICON: Partial<Record<TravelMode, LucideIcon>> = {
  walk: Footprints,
  drive: Car,
  transit: TrainFront,
  cycle: Bike,
};

export function LegRow({
  leg,
  from,
  to,
  directions,
  currency,
}: {
  leg: Leg;
  from: NamedPoint;
  to: NamedPoint;
  directions: "google" | "kakao";
  currency: string;
}) {
  const t = useTranslations("planner");
  const Icon = MODE_ICON[leg.mode] ?? Footprints;
  const minutes = Math.max(1, Math.round(leg.route.seconds / 60));
  const url = providers().directions(directions).url(from, to, leg.mode);
  return (
    <li className="flex items-center gap-2 py-0.5 pl-[19px] text-[12.5px] text-mute">
      <span aria-hidden className="h-5 border-l-2 border-dotted border-line" />
      <Icon aria-hidden className="size-3.5" />
      <span
        className="num"
        title={leg.route.quality === "known" ? t("known") : t("estimate")}
      >
        {leg.route.quality === "known" ? "" : "≈ "}
        {t("leg", {
          minutes: fmtDuration(minutes),
          distance: fmtKm(leg.route.meters),
        })}
        {leg.route.fare ? ` · ${fmtMoney(leg.route.fare, currency)}` : ""}
      </span>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="ml-auto font-semibold text-action hover:underline"
      >
        {t("directions")}
      </a>
    </li>
  );
}
