"use client";
/** Map legend: one toggle per day (its colour, its number), plus places to visit and bookings. */
import { BedDouble, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import type { TripView } from "@/features/planner/derive";
import { usePlannerUi } from "@/features/planner/ui-store";
import { LIST_GREY, textOn } from "@/lib/colour";
import { cn } from "@/lib/utils";

export function Legend({ view }: { view: TripView }) {
  const t = useTranslations("map");
  const hiddenDays = usePlannerUi((s) => s.hiddenDays);
  const hideSaved = usePlannerUi((s) => s.hideSaved);
  const hideBookings = usePlannerUi((s) => s.hideBookings);
  const { toggleDay, toggleLayer } = usePlannerUi.getState();
  const chip = "grid size-6 place-items-center rounded-full text-[11px] font-extrabold transition-opacity outline-none focus-visible:ring-2 focus-visible:ring-action";
  return (
    <div
      role="group"
      aria-label={t("legend")}
      data-legend
      className="absolute top-3 left-3 flex max-w-[calc(100%-70px)] flex-wrap gap-1 rounded-lg bg-surface/90 p-1.5 shadow"
    >
      {view.days.map((d) => {
        const shown = !(hiddenDays[d.day.id] ?? d.day.hiddenOnMap);
        return (
          <button
            key={d.day.id}
            type="button"
            aria-pressed={shown}
            aria-label={t("toggleDay", { n: d.n })}
            title={d.date ?? undefined}
            onClick={() => toggleDay(d.day.id)}
            className={cn(chip, "num", !shown && "opacity-30 line-through")}
            style={{ background: d.colour, color: textOn(d.colour) }}
          >
            {d.n}
          </button>
        );
      })}
      {view.lists.length > 0 && (
        <button
          type="button"
          aria-pressed={!hideSaved}
          aria-label={t("saved")}
          title={t("saved")}
          onClick={() => toggleLayer("saved")}
          className={cn(chip, "border-2 border-white", hideSaved && "opacity-30")}
          style={{ background: LIST_GREY, color: textOn(LIST_GREY) }}
        >
          <MapPin aria-hidden className="size-3.5" />
        </button>
      )}
      {view.reservations.some((r) => r.lat != null) && (
        <button
          type="button"
          aria-pressed={!hideBookings}
          aria-label={t("bookingsLayer")}
          title={t("bookingsLayer")}
          onClick={() => toggleLayer("bookings")}
          className={cn(chip, "border-2 border-violet bg-white text-violet", hideBookings && "opacity-30")}
        >
          <BedDouble aria-hidden className="size-3.5" />
        </button>
      )}
    </div>
  );
}
