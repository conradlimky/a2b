"use client";
/**
 * The connector between two stops: mode, time, distance and the cost for that mode (D62), with
 * rush-hour and crowd-event flags (D67). Clicking anywhere but the mode control opens the route panel.
 */
import { Bike, Car, ChevronDown, Footprints, Plane, TrainFront, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import type { CityPack } from "@/city-packs/types";
import { useUpdateItem } from "@/data/hooks";
import { legTraffic, rushCount } from "@/domain/traffic";
import type { TravelMode } from "@/domain/types";
import { clock, fmtKm } from "@/lib/display";
import { fmtDuration } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { DirectionsId, NamedPoint } from "@/providers/directions";
import { Money } from "@/features/budget/MoneyText";
import type { Leg } from "./legs";
import { RoutePanel } from "./RoutePanel";

export const MODE_ICON: Record<TravelMode, LucideIcon> = {
  walk: Footprints,
  drive: Car,
  transit: TrainFront,
  cycle: Bike,
  flight: Plane,
  none: Footprints,
};
const MODES: TravelMode[] = ["transit", "walk", "drive", "cycle", "none"];

interface Props {
  tripId: string;
  fromId: string;
  /** the stop's chosen mode (the leg may fall back to the city default) */
  mode: TravelMode;
  leg: Leg | undefined;
  from: NamedPoint;
  to: NamedPoint;
  /** the pack where the leg starts, else the day's: fare tables, rush hours and crowd events */
  city: CityPack | null;
  app: DirectionsId;
  date: string | null;
  /** what the fare is in: the city's money, not the trip's */
  currency: string;
  editable: boolean;
}

export function LegRow({ tripId, fromId, mode, leg, from, to, city, app, date, currency, editable }: Props) {
  const t = useTranslations("planner");
  const tm = useTranslations("modes");
  const update = useUpdateItem(tripId);
  const [open, setOpen] = useState(false);
  const shown = leg?.mode ?? mode;
  const Icon = MODE_ICON[shown];
  const minutes = leg ? fmtDuration(Math.max(1, Math.round(leg.route.seconds / 60))) : "";
  const traffic = leg ? legTraffic(city, date, leg.depart, from) : { rush: false, event: null };
  const panelId = `route-${fromId}`;
  return (
    <li className="pl-[19px] text-[12.5px] text-mute" data-leg={fromId}>
      <div
        className="flex min-h-7 cursor-pointer items-center gap-2 rounded-md py-0.5 hover:bg-sunk/60"
        onClick={(e) => {
          if (!leg || (e.target as HTMLElement).closest("[data-mode-control]")) return;
          setOpen((o) => !o);
        }}
      >
        <span aria-hidden className="h-5 border-l-2 border-dotted border-line" />
        {editable ? (
          <label className="relative inline-flex items-center" data-mode-control>
            <span className="sr-only">{t("modeLabel", { from: from.name })}</span>
            <Icon aria-hidden className="pointer-events-none absolute left-1 size-3.5" />
            <select
              value={mode}
              onChange={(e) =>
                update.mutate(
                  { id: fromId, patch: { travelModeToNext: e.target.value as TravelMode } },
                  { onError: (err) => toast.error(err.message) },
                )
              }
              className="min-h-7 appearance-none rounded-md border border-transparent bg-transparent py-0 pr-1 pl-6 text-[12.5px] text-mute outline-none hover:border-line focus-visible:border-action"
            >
              {MODES.map((m) => (
                <option key={m} value={m}>
                  {tm(m)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <Icon aria-label={tm(shown)} className="size-3.5" data-mode-control />
        )}
        {leg && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            className="flex min-h-7 flex-1 flex-wrap items-center gap-x-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-action"
            onClick={(e) => {
              e.stopPropagation();
              setOpen((o) => !o);
            }}
          >
            <span className="sr-only">{tm(shown)}: </span>
            <span className="num" data-leg-figures>
              {t("leg", { minutes, distance: fmtKm(leg.route.meters) })}
            </span>
            <span className="num" data-leg-cost>
              {leg.mode === "walk" || leg.route.fare === 0 ? t("free") : leg.route.fare != null ? <Money amount={leg.route.fare} currency={currency} focusable={false} /> : null}
            </span>
            {traffic.rush && city && (
              <span
                data-flag="rush"
                title={t("rushFlagTitle", { time: clock(leg.depart!), count: rushCount(city, leg.depart!), total: city.rush.length })}
                className="rounded-full bg-rush px-1.5 text-[11.5px] font-semibold text-action-ink"
              >
                {t("rushFlag")}
              </span>
            )}
            {traffic.event && (
              <span data-flag="event" title={traffic.event.detail} className="rounded-full bg-[var(--event-fill)] px-1.5 text-[11.5px] font-semibold text-[#0b1220]">
                {traffic.event.short}
              </span>
            )}
            <span className="sr-only">. {t("routeDetails")}</span>
            <ChevronDown aria-hidden className={cn("ml-auto size-3.5 transition-transform", open && "rotate-180")} />
          </button>
        )}
      </div>
      {leg && open && <RoutePanel id={panelId} leg={leg} from={from} to={to} city={city} app={app} event={traffic.event} currency={currency} />}
    </li>
  );
}
