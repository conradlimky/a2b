/** DOM for HTML markers: numbered day pins and booking pins. Kept framework-free for MapLibre. */
import { textOn } from "@/lib/colour";
import type { MapPin } from "@/providers/map/types";

const ICON_PATH: Record<NonNullable<MapPin["icon"]>, string> = {
  bed: "M2 18v-6a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v6M2 14h20M6 9V6h5v3",
  plane:
    "M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z",
  train:
    "M8 3h8a4 4 0 0 1 4 4v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a4 4 0 0 1 4-4zM4 11h16M8 18l-2 3M16 18l2 3",
  car: "M5 17h14v-5l-2-5H7l-2 5zM7 17v2M17 17v2M5 12h14",
  ticket: "M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 0 0-4V4H3z",
};

export function stopMarkerEl(pin: MapPin): HTMLElement {
  const el = document.createElement("div");
  el.className = "a2b-pin";
  el.dataset.id = pin.id;
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = pin.glyph;
  b.setAttribute("aria-label", `${pin.glyph}. ${pin.label}`);
  b.style.background = pin.colour;
  b.style.color = textOn(pin.colour);
  el.append(b);
  return el;
}

export function bookingMarkerEl(pin: MapPin): HTMLElement {
  const el = document.createElement("div");
  el.className = "a2b-pin a2b-pin-booking";
  el.dataset.id = pin.id;
  const b = document.createElement("button");
  b.type = "button";
  b.setAttribute("aria-label", pin.label);
  b.title = pin.label;
  b.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON_PATH[pin.icon ?? "ticket"]}"/></svg>`;
  el.append(b);
  return el;
}
