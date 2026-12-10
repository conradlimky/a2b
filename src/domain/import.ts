/**
 * Import (M10): place names, CSV or KML → rows → a proposal (the same diff-and-accept as the
 * assistant). Rows without coordinates are resolved through the places provider.
 */
import { bySortKey } from "@/lib/order";
import type { Change, Proposal, Resolve } from "./ai/proposal";
import type { TripBundle } from "./types";
import { haversineKm } from "@/lib/geo";
import { nameKey, SAME_PLACE_KM } from "./trip-log";

export interface ImportRow {
  name: string;
  /** day number (1…) or ISO date; null = the chosen default day */
  day: number | string | null;
  plan: string | null;
  start: string | null;
  minutes: number | null;
  notes: string;
  address: string;
  lat: number | null;
  lng: number | null;
}

const row = (name: string, extra: Partial<ImportRow> = {}): ImportRow => ({
  name, day: null, plan: null, start: null, minutes: null, notes: "", address: "", lat: null, lng: null, ...extra,
});

export const MAX_ROWS = 300;

/** One place per line; bullets, numbering and "1." / "B2." labels are dropped. */
export function parseNames(text: string): ImportRow[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•·]|\d+[.)]|[A-Z]\d+\.)\s*/, "").trim())
    .filter((l) => l.length > 1)
    .slice(0, MAX_ROWS)
    .map((n) => row(n.slice(0, 200)));
}

/** RFC 4180 records (quotes, doubled quotes, commas and newlines inside quotes). */
export function csvRecords(text: string): string[][] {
  const out: string[][] = [];
  let rec: string[] = [];
  let f = "";
  let q = false;
  const endField = () => {
    rec.push(f);
    f = "";
  };
  const endRecord = () => {
    endField();
    out.push(rec);
    rec = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        f += '"';
        i++;
      } else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") endField();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      endRecord();
    } else f += c;
  }
  if (f || rec.length) endRecord();
  return out.filter((r) => r.some((x) => x.trim()));
}

const COLS: Record<keyof Omit<ImportRow, "name"> | "name", RegExp> = {
  name: /^(name|title|place|stop)$/i,
  day: /^(day|date)$/i,
  plan: /^plan$/i,
  start: /^(time|start|start time)$/i,
  minutes: /^(minutes|duration|length)$/i,
  notes: /^(notes?|description)$/i,
  address: /^address$/i,
  lat: /^(lat|latitude)$/i,
  lng: /^(lng|lon|long|longitude)$/i,
};
const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const num = (s: string | undefined) => (s && s.trim() !== "" && Number.isFinite(Number(s)) ? Number(s) : null);

/** CSV with a header row (name required; day, plan, time, minutes, notes, address, lat, lng optional). */
export function parseCsv(text: string): ImportRow[] {
  const [head, ...recs] = csvRecords(text);
  if (!head) return [];
  const idx = Object.fromEntries(
    Object.entries(COLS).map(([k, re]) => [k, head.findIndex((h) => re.test(h.trim()))]),
  ) as Record<keyof ImportRow, number>;
  if (idx.name < 0) return parseNames(text);
  const get = (r: string[], k: keyof ImportRow) => (idx[k] >= 0 ? (r[idx[k]] ?? "").trim() : "");
  return recs.slice(0, MAX_ROWS).flatMap((r) => {
    const name = get(r, "name");
    if (!name) return [];
    const day = get(r, "day");
    const t = TIME.exec(get(r, "start"));
    const lat = num(get(r, "lat"));
    const lng = num(get(r, "lng"));
    const ok = lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    const minutes = num(get(r, "minutes"));
    return [row(name.slice(0, 200), {
      day: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : num(day.replace(/^day\s*/i, "")),
      plan: /^[A-Z]$/i.test(get(r, "plan")) ? get(r, "plan").toUpperCase() : null,
      start: t ? `${t[1].padStart(2, "0")}:${t[2]}` : null,
      minutes: minutes != null && minutes >= 5 && minutes <= 720 ? Math.round(minutes) : null,
      notes: get(r, "notes").slice(0, 2000),
      address: get(r, "address").slice(0, 300),
      lat: ok ? lat : null,
      lng: ok ? lng : null,
    })];
  });
}

/** KML placemarks with points; a "Day n" folder sets the day, a "Plan X" folder the plan (as A2B exports). */
export function parseKml(text: string, parser = new DOMParser()): ImportRow[] {
  const doc = parser.parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) return [];
  const rows: ImportRow[] = [];
  for (const pm of Array.from(doc.getElementsByTagName("Placemark"))) {
    const coords = pm.getElementsByTagName("Point")[0]?.getElementsByTagName("coordinates")[0]?.textContent?.trim();
    if (!coords) continue;
    const [lng, lat] = coords.split(",").map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    let day: number | null = null;
    let plan: string | null = null;
    for (let f = pm.parentElement; f; f = f.parentElement) {
      if (f.tagName !== "Folder") continue;
      const fname = Array.from(f.children).find((c) => c.tagName === "name")?.textContent ?? "";
      const d = /\bday\s*(\d+)/i.exec(fname);
      const p = /^plan\s+([A-Z])\b/i.exec(fname);
      if (d && day == null) day = Number(d[1]);
      if (p && plan == null) plan = p[1].toUpperCase();
    }
    const name = (Array.from(pm.children).find((c) => c.tagName === "name")?.textContent ?? "").replace(/^[A-Z]?\d+\.\s+/, "").trim();
    const desc = Array.from(pm.children).find((c) => c.tagName === "description")?.textContent ?? "";
    rows.push(row(name || "Pin", { day, plan: plan ?? (day != null ? "A" : null), lat, lng, notes: desc.trim().slice(0, 2000) }));
    if (rows.length >= MAX_ROWS) break;
  }
  return rows;
}

/** Rows → a proposal of "add" changes, in order, to the row's day and plan (else the default day's Plan A). */
export async function importProposal(b: TripBundle, rows: ImportRow[], defaultDayId: string, resolve: Resolve): Promise<Proposal> {
  const days = bySortKey(b.days);
  const changes: Change[] = [];
  const skipped: Proposal["skipped"] = [];
  for (const r of rows) {
    const day = typeof r.day === "number" ? days[r.day - 1] : typeof r.day === "string" ? days.find((d) => d.date === r.day) : days.find((d) => d.id === defaultDayId);
    if (!day) {
      skipped.push({ key: "noDay", values: { n: String(r.day) } });
      continue;
    }
    const plans = b.plans.filter((p) => p.dayId === day.id);
    const plan = plans.find((p) => p.label === (r.plan ?? "A")) ?? plans.find((p) => p.isPrimary);
    if (!plan) {
      skipped.push({ key: "noPlan", values: { plan: r.plan ?? "A" } });
      continue;
    }
    const near = b.trip.center;
    const place =
      r.lat != null && r.lng != null
        ? { name: r.name, lat: r.lat, lng: r.lng, address: r.address }
        : await resolve(r.address ? `${r.name} ${r.address}` : r.name, near).catch(() => null) ?? (r.address ? await resolve(r.name, near).catch(() => null) : null);
    if (!place) {
      skipped.push({ key: "notFound", values: { query: r.name } });
      continue;
    }
    // already on that plan, or earlier in this import (D90)
    const same = (x: { name: string; lat: number | null; lng: number | null }) =>
      nameKey(x.name) === nameKey(place.name) || (x.lat != null && x.lng != null && place.lat != null && place.lng != null && haversineKm({ lat: x.lat, lng: x.lng }, { lat: place.lat, lng: place.lng }) <= SAME_PLACE_KM);
    const there = b.items.some((i) => i.dayPlanId === plan.id && same(i)) || changes.some((c) => c.kind === "add" && c.planId === plan.id && same(c.place));
    if (there) {
      skipped.push({ key: "already", values: { name: place.name, n: String(days.indexOf(day) + 1) } });
      continue;
    }
    changes.push({ kind: "add", dayId: day.id, planId: plan.id, note: r.notes, place, start: r.start, minutes: r.minutes });
  }
  return { changes, skipped };
}
