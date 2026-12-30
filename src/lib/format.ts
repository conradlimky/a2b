/** Display formatting through Intl. Calendar dates ("YYYY-MM-DD") are formatted as UTC so they never shift. */
const LOCALE = "en-GB";
const utc = (date: string) => new Date(`${date}T00:00:00Z`);

const fDay = new Intl.DateTimeFormat(LOCALE, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const fShort = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", timeZone: "UTC" });
const fLong = new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const fmtDay = (date: string) => fDay.format(utc(date));
export const fmtShortDate = (date: string) => fShort.format(utc(date));
export const fmtLongDate = (date: string) => fLong.format(utc(date));

export function fmtDateRange(a: string | null, b: string | null): string {
  if (!a) return "";
  if (!b || a === b) return fmtShortDate(a);
  const sameYear = a.slice(0, 4) === b.slice(0, 4);
  return `${fmtShortDate(a)}${sameYear ? "" : ` ${a.slice(0, 4)}`} – ${fmtShortDate(b)} ${b.slice(0, 4)}`;
}

const money = new Map<string, Intl.NumberFormat>();
export function fmtMoney(amount: number, currency: string): string {
  let f = money.get(currency);
  if (!f) {
    // Intl throws on anything else, which would take the whole page down with it
    if (!/^[A-Za-z]{3}$/.test(currency)) return `${currency} ${amount}`.trim();
    // ₩ and ¥ are unambiguous; "$" alone is not, so other currencies keep their full symbol (S$, US$…).
    // Digits are the currency's own (none for ₩, ¥, ₫), the same as decimals() in the budget.
    f = new Intl.NumberFormat(LOCALE, { style: "currency", currency, currencyDisplay: ["KRW", "JPY"].includes(currency) ? "narrowSymbol" : "symbol" });
    money.set(currency, f);
  }
  return f.format(amount);
}

/** −3° with a true minus sign. */
export const fmtDeg = (v: number) => `${Math.round(v) < 0 ? "−" : ""}${Math.abs(Math.round(v))}°`;
