/** Dates are ISO `YYYY-MM-DD` strings; clock times are minutes after local midnight. */

export const parseHM = (s: string | null | undefined): number | null => {
  const m = /^(\d{1,2}):(\d{2})/.exec(s ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

export const fmtHM = (min: number): string => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

export const fmtDuration = (min: number): string => {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
};

const parts = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d };
};

export const addDays = (date: string, n: number): string => {
  const { y, m, d } = parts(date);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

export const daysBetween = (a: string, b: string): number => {
  const A = parts(a);
  const B = parts(b);
  return Math.round((Date.UTC(B.y, B.m - 1, B.d) - Date.UTC(A.y, A.m - 1, A.d)) / 864e5);
};

/** 0 = Sunday … 6 = Saturday */
export const weekday = (date: string): number => {
  const { y, m, d } = parts(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

export const julianDay = (date: string): number => {
  const { y, m, d } = parts(date);
  return Date.UTC(y, m - 1, d) / 864e5 + 2440587.5;
};

const tzFormatters = new Map<string, Intl.DateTimeFormat>();
function tzParts(ms: number, tz: string): Record<string, number> {
  let f = tzFormatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    tzFormatters.set(tz, f);
  }
  const o: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(ms))) if (p.type !== "literal") o[p.type] = Number(p.value);
  return o;
}

/** Minutes after local midnight in `tz` for an instant. */
export const minutesInTz = (ms: number, tz: string): number => {
  const o = tzParts(ms, tz);
  return o.hour * 60 + o.minute + o.second / 60;
};

/** UTC offset of `tz` at an instant, in minutes (Seoul = +540). */
export const tzOffsetMinutes = (ms: number, tz: string): number => {
  const o = tzParts(ms, tz);
  return (Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second) - Math.floor(ms / 1000) * 1000) / 60000;
};

/** The instant (epoch ms) of a wall-clock date + time in `tz`, DST-safe. */
export const zonedToUtc = (date: string, time: string, tz: string): number => {
  const { y, m, d } = parts(date);
  const [h, mi] = (time || "00:00").split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const off = tzOffsetMinutes(guess, tz);
  let ms = guess - off * 60000;
  const off2 = tzOffsetMinutes(ms, tz);
  if (off2 !== off) ms = guess - off2 * 60000;
  return ms;
};

export const isValidTz = (tz: string): boolean => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};
