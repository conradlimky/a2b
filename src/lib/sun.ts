import { julianDay, minutesInTz } from "./time";

/** Sun times for one date and place, in minutes after local midnight (NOAA sunrise equation). */
export interface SunDay {
  rise: number;
  set: number;
  noon: number;
  /** civil dawn / dusk (sun 6° below the horizon) */
  dawn: number;
  dusk: number;
  /** minutes of daylight */
  length: number;
  /** solar declination (radians) and latitude, for altitude at any minute */
  dec: number;
  lat: number;
}

const RAD = Math.PI / 180;
const cache = new Map<string, SunDay | null>();

export function sunTimes(date: string, lat: number, lng: number, tz: string): SunDay | null {
  const key = `${date}|${lat.toFixed(2)}|${lng.toFixed(2)}|${tz}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  const n = Math.ceil(julianDay(date) - 2451545 + 0.0008);
  const js = n - lng / 360;
  const M = (357.5291 + 0.98560028 * js) % 360;
  const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
  const lam = (M + C + 180 + 102.9372) % 360;
  const jt = 2451545 + js + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * lam * RAD);
  const dec = Math.asin(Math.sin(lam * RAD) * Math.sin(23.4397 * RAD));
  const hourAngle = (alt: number) => {
    const c = (Math.sin(alt * RAD) - Math.sin(lat * RAD) * Math.sin(dec)) / (Math.cos(lat * RAD) * Math.cos(dec));
    return c < -1 || c > 1 ? null : Math.acos(c) / RAD;
  };
  const toMs = (j: number) => (j - 2440587.5) * 864e5;
  const w0 = hourAngle(-0.833);
  const w6 = hourAngle(-6);
  let out: SunDay | null = null;
  if (w0 != null) {
    const rise = minutesInTz(toMs(jt - w0 / 360), tz);
    const set = minutesInTz(toMs(jt + w0 / 360), tz);
    out = {
      rise,
      set,
      noon: minutesInTz(toMs(jt), tz),
      dawn: w6 != null ? minutesInTz(toMs(jt - w6 / 360), tz) : rise,
      dusk: w6 != null ? minutesInTz(toMs(jt + w6 / 360), tz) : set,
      length: (w0 / 360) * 2 * 1440,
      dec,
      lat,
    };
  }
  cache.set(key, out);
  return out;
}

/** Sun altitude in degrees at a minute of the day. */
export function altitudeAt(sun: SunDay, minute: number): number {
  const h = (minute - sun.noon) * 0.25 * RAD;
  return (
    Math.asin(Math.sin(sun.lat * RAD) * Math.sin(sun.dec) + Math.cos(sun.lat * RAD) * Math.cos(sun.dec) * Math.cos(h)) /
    RAD
  );
}

/** First minute (morning or evening side) the sun crosses `target` degrees. */
export function whenAltitude(sun: SunDay, target: number, evening: boolean): number | null {
  const a = evening ? sun.noon : sun.noon - 720;
  const b = evening ? sun.noon + 720 : sun.noon;
  let prev: number | null = null;
  for (let m = a; m <= b; m += 1) {
    const v = altitudeAt(sun, m);
    if (prev != null && (prev - target) * (v - target) <= 0) return m;
    prev = v;
  }
  return null;
}

/** Evening golden hour start (6°), sunset glow end (−4°) and end of civil twilight (−6°). */
export const goldenEvening = (sun: SunDay) => [
  whenAltitude(sun, 6, true),
  whenAltitude(sun, -4, true),
  whenAltitude(sun, -6, true),
];
