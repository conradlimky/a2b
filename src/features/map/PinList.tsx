"use client";
/**
 * The map's stop pins as buttons (D95): the pins themselves are drawn by MapLibre, so keyboards and
 * screen readers reach them here. Hidden until focused; the focused one shows over the map and
 * highlights its pin and row, as hovering does. Enter selects it and scrolls the plan to it.
 */
import { useTranslations } from "next-intl";
import { usePlannerUi } from "@/features/planner/ui-store";
import { textOn } from "@/lib/colour";
import type { MapPin } from "@/providers/map/types";

export function PinList({ stops }: { stops: MapPin[] }) {
  const t = useTranslations("map");
  const { hover, select } = usePlannerUi.getState();
  if (!stops.length) return null;
  return (
    <ul aria-label={t("pins")} className="contents">
      {stops.map((p) => (
        <li key={p.id} className="contents">
          <button
            type="button"
            data-map-pin={p.id}
            data-day={p.dayId}
            aria-label={`${p.glyph}. ${p.label}`}
            onFocus={() => hover(p.id)}
            onBlur={() => hover(null)}
            onClick={() => {
              select(p.id);
              document.querySelector(`[data-item="${p.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
            className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-10 focus:flex focus:items-center focus:gap-2 focus:rounded-full focus:bg-surface focus:py-1 focus:pr-3 focus:pl-1 focus:text-[13.5px] focus:font-semibold focus:shadow-md focus:outline-none focus:ring-2 focus:ring-action"
          >
            <span data-pin-glyph aria-hidden className="grid h-6 min-w-6 place-items-center rounded-full px-1 text-[12px] font-extrabold" style={{ background: p.colour, color: textOn(p.colour) }}>
              {p.glyph}
            </span>
            <span aria-hidden>{p.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
