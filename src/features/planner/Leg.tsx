"use client";
/** The connector between two stops: mode, time, distance, fare and a directions link. */
import { Bike, Car, Footprints, Plane, TrainFront, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useUpdateItem } from "@/data/hooks";
import type { TravelMode } from "@/domain/types";
import { fmtKm, fmtMoney } from "@/lib/format";
import { fmtDuration } from "@/lib/time";
import type { NamedPoint } from "@/providers/directions";
import { providers } from "@/providers/registry";
import type { Leg } from "./legs";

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
  directions: "google" | "kakao";
  currency: string;
  editable: boolean;
}

export function LegRow({ tripId, fromId, mode, leg, from, to, directions, currency, editable }: Props) {
  const t = useTranslations("planner");
  const tm = useTranslations("modes");
  const update = useUpdateItem(tripId);
  const shown = leg?.mode ?? mode;
  const Icon = MODE_ICON[shown];
  const url = leg ? providers().directions(directions).url(from, to, leg.mode) : null;
  return (
    <li className="flex min-h-7 items-center gap-2 py-0.5 pl-[19px] text-[12.5px] text-mute" data-leg={fromId}>
      <span aria-hidden className="h-5 border-l-2 border-dotted border-line" />
      {editable ? (
        <label className="relative inline-flex items-center">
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
        <Icon aria-label={tm(shown)} className="size-3.5" />
      )}
      {leg && (
        <span className="num" title={leg.route.quality === "known" ? t("known") : t("estimate")}>
          {leg.route.quality === "known" ? "" : "≈ "}
          {t("leg", {
            minutes: fmtDuration(Math.max(1, Math.round(leg.route.seconds / 60))),
            distance: fmtKm(leg.route.meters),
          })}
          {leg.route.fare ? ` · ${fmtMoney(leg.route.fare, currency)}` : ""}
        </span>
      )}
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="ml-auto font-semibold text-action hover:underline">
          {t(directions === "kakao" ? "directionsKakao" : "directionsGoogle")}
        </a>
      )}
    </li>
  );
}
