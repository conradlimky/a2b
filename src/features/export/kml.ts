/**
 * KML export (M10): one folder per day in the day's colour, Plan A's stops numbered 1, 2… with
 * its route as a line (along the streets, where known), other plans as subfolders (B1, B2…). Opens in Google My Maps and Earth.
 */
import { plainText } from "@/lib/rich";
import type { DayView, PlanView, TripView } from "@/features/planner/derive";
import type { StreetPaths } from "@/features/planner/legs";
import { fmtDay } from "@/lib/format";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** "#RRGGBB" → KML's aabbggrr. */
export function kmlColour(hex: string, alpha = "ff"): string {
  const h = hex.replace("#", "").toLowerCase();
  return `${alpha}${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}`;
}

const located = (p: PlanView) => p.items.filter((i) => i.lat != null && i.lng != null);

function placemarks(p: PlanView, style: string): string {
  return located(p)
    .map((i) => {
      const label = p.labels.get(i.id);
      const desc = [i.startTime && `${i.startTime}${i.durationMinutes ? ` · ${i.durationMinutes} min` : ""}`, i.address, plainText(i.notes)]
        .filter(Boolean)
        .join("\n");
      return `<Placemark><name>${esc(label ? `${label}. ${i.name}` : i.name)}</name>${desc ? `<description>${esc(desc)}</description>` : ""}<styleUrl>#${style}</styleUrl><Point><coordinates>${i.lng},${i.lat},0</coordinates></Point></Placemark>`;
    })
    .join("");
}

function route(p: PlanView, style: string, name: string, streets: StreetPaths): string {
  const stops = located(p);
  if (stops.length < 2) return "";
  const pts = stops.flatMap((i): [number, number][] => [[i.lat!, i.lng!], ...(streets[i.id] ?? [])]);
  return `<Placemark><name>${esc(name)}</name><styleUrl>#${style}</styleUrl><LineString><tessellate>1</tessellate><coordinates>${pts.map(([lat, lng]) => `${lng},${lat},0`).join(" ")}</coordinates></LineString></Placemark>`;
}

const dayName = (d: DayView) => `Day ${d.n}${d.date ? ` · ${fmtDay(d.date)}` : ""}${d.day.title ? ` · ${d.day.title}` : ""}`;

export function tripKml(v: TripView, streets: StreetPaths = {}): string {
  const styles = v.days
    .map((d) => {
      const c = kmlColour(d.colour);
      return `<Style id="day${d.n}"><IconStyle><color>${c}</color><scale>1.1</scale><Icon><href>https://maps.google.com/mapfiles/kml/paddle/wht-blank.png</href></Icon></IconStyle><LabelStyle><scale>0.8</scale></LabelStyle><LineStyle><color>${c}</color><width>4</width></LineStyle></Style>`;
    })
    .join("");
  const folders = v.days
    .map((d) => {
      const [a, ...others] = d.plans;
      const style = `day${d.n}`;
      const sub = others
        .map((p) => {
          const title = `Plan ${p.plan.label}${p.plan.title ? `: ${p.plan.title}` : ""}`;
          return `<Folder><name>${esc(title)}</name>${placemarks(p, style)}${route(p, style, `${title} route`, streets)}</Folder>`;
        })
        .join("");
      return `<Folder><name>${esc(dayName(d))}</name>${a ? placemarks(a, style) + route(a, style, `Day ${d.n} route`, streets) : ""}${sub}</Folder>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(v.bundle.trip.title)}</name>${styles}${folders}</Document></kml>\n`;
}
