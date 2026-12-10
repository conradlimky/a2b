/**
 * Photos on stops (M16, D91): which day and stop a photo belongs to, from the time and place
 * the camera recorded. The day comes from the photo's date when it's a trip day; the stop is the
 * one running at that time (with 30 minutes' grace after it), else the nearest within 300 m.
 */
import { haversineKm } from "@/lib/geo";
import type { PhotoMeta } from "@/lib/exif";
import { parseHM } from "@/lib/time";
import type { Item } from "./types";

export interface MatchDay {
  id: string;
  date: string | null;
  /** the day's stops, every plan */
  items: Item[];
}

export interface PhotoMatch {
  dayId: string;
  itemId: string | null;
  /** how the stop was found */
  by: "time" | "place" | null;
}

export const GRACE_MINUTES = 30;
export const NEAR_KM = 0.3;

export function matchPhoto(meta: PhotoMeta | null, uploadDayId: string, days: MatchDay[]): PhotoMatch {
  const day = (meta?.date && days.find((d) => d.date === meta.date)) || days.find((d) => d.id === uploadDayId);
  if (!day) return { dayId: uploadDayId, itemId: null, by: null };
  const stops = day.items.filter((i) => i.type === "place");
  // the camera clock only says something about this day when the dates agree (or there is no date)
  if (meta?.minutes != null && (!meta.date || meta.date === day.date)) {
    const running = stops.filter((i) => {
      const s = parseHM(i.startTime);
      return s != null && s <= meta.minutes! && meta.minutes! <= s + (i.durationMinutes ?? 30) + GRACE_MINUTES;
    });
    // visited stops win (Plan A and B can share a time); then the latest to start
    const pick = running.sort((a, b) => Number(b.visited) - Number(a.visited) || (parseHM(b.startTime) ?? 0) - (parseHM(a.startTime) ?? 0))[0];
    if (pick) return { dayId: day.id, itemId: pick.id, by: "time" };
  }
  if (meta?.lat != null && meta.lng != null) {
    const at = { lat: meta.lat, lng: meta.lng };
    const near = stops
      .flatMap((i) => (i.lat != null && i.lng != null ? [{ i, km: haversineKm(at, { lat: i.lat, lng: i.lng }) }] : []))
      .filter((x) => x.km <= NEAR_KM)
      .sort((a, b) => a.km - b.km)[0];
    if (near) return { dayId: day.id, itemId: near.i.id, by: "place" };
  }
  return { dayId: day.id, itemId: null, by: null };
}
