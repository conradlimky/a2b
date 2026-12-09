/** Expenses as CSV (RFC 4180): one row per expense, one "owes" column per person, trip currency totals. */
import { decimals, expenseMinor, fromMinor, owed } from "./budget";
import type { TripBundle } from "./types";

const cell = (v: string | number) => {
  const s = String(v);
  // quote when needed; a leading = + - @ is defused so spreadsheets don't run it as a formula
  const safe = /^[=+\-@]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function expensesCsv(b: TripBundle): string {
  const cur = b.trip.currency;
  const fix = (minor: number) => fromMinor(minor, cur).toFixed(decimals(cur));
  const people = b.members.filter((m) => m.status === "active");
  const name = (id: string) => b.members.find((m) => m.id === id)?.displayName ?? "?";
  const head = ["Date", "Description", "Category", "Amount", "Currency", "Rate", `Amount (${cur})`, "Paid by", "Split",
    ...people.map((p) => `${p.displayName} owes (${cur})`)];
  const rows = [...b.expenses]
    .sort((x, y) => x.date.localeCompare(y.date) || x.description.localeCompare(y.description))
    .map((e) => {
      const o = owed(e, cur);
      return [e.date, e.description, e.category, e.amount.toFixed(decimals(e.currency)), e.currency, e.fxRate,
        fix(expenseMinor(e, cur)), name(e.paidBy), e.splitType, ...people.map((p) => fix(o.get(p.id) ?? 0))];
    });
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
