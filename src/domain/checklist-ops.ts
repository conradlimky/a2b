/** Checklist changes on a bundle, shared by the optimistic cache and the fixture backend. Pure. */
import { bySortKey } from "@/lib/order";
import type { Checklist, ChecklistItem, TripBundle } from "./types";

/** A checklist without its items (what a save writes). */
export type ChecklistHead = Omit<Checklist, "items">;

export const headOf = ({ id, tripId, dayId, title, kind, sortKey, slotNames }: Checklist): ChecklistHead => ({ id, tripId, dayId, title, kind, sortKey, slotNames });

export const withChecklist = (b: TripBundle, c: ChecklistHead): TripBundle => {
  const had = b.checklists.find((x) => x.id === c.id);
  const next = { ...c, items: had?.items ?? [] };
  return { ...b, checklists: had ? b.checklists.map((x) => (x.id === c.id ? next : x)) : [...b.checklists, next] };
};

export const withChecklistItem = (b: TripBundle, v: { checklistId: string; item: ChecklistItem }): TripBundle => ({
  ...b,
  checklists: b.checklists.map((c) => {
    if (c.id !== v.checklistId) return c;
    const has = c.items.some((i) => i.id === v.item.id);
    return { ...c, items: bySortKey(has ? c.items.map((i) => (i.id === v.item.id ? v.item : i)) : [...c.items, v.item]) };
  }),
});

export const withoutChecklistItem = (b: TripBundle, id: string): TripBundle => ({
  ...b,
  checklists: b.checklists.map((c) => ({ ...c, items: c.items.filter((i) => i.id !== id) })),
});

/** What's still to buy on a list, per currency: unticked items with an amount (each). */
export function stillToBuy(c: Checklist): Map<string, number> {
  const out = new Map<string, number>();
  for (const i of c.items) if (!i.done && i.amount != null && i.currency) out.set(i.currency, (out.get(i.currency) ?? 0) + i.amount * (i.qty ?? 1));
  return out;
}

const SYMBOL: Record<string, string> = { "₩": "KRW", "¥": "JPY", $: "USD", "€": "EUR", "£": "GBP", "฿": "THB", "₫": "VND", "₱": "PHP", "₹": "INR" };
const DOLLARS = ["USD", "SGD", "AUD", "NZD", "CAD", "HKD", "TWD"];
/** "$" on a dollar trip is that trip's dollar, and "¥" on a yuan trip is yuan */
const ofSymbol = (sym: string, trip: string) => ((sym === "$" && DOLLARS.includes(trip)) || (sym === "¥" && trip === "CNY") ? trip : SYMBOL[sym]);

/**
 * "Crampons, ₩20,000" / "Ticket, $495" / "Pocket wifi, 4200 JPY" → text + amount; anything else is
 * plain text. A bare number after the comma is in `fallback` (the trip currency).
 */
export function parsePriced(text: string, fallback: string): { text: string; amount: number | null; currency: string | null } {
  const t = text.trim();
  const sym = /^(.*?),\s*([₩¥$€£฿₫₱₹])\s?([\d,]+(?:\.\d+)?)$/.exec(t);
  if (sym) return { text: sym[1].trim(), amount: Number(sym[3].replace(/,/g, "")), currency: ofSymbol(sym[2], fallback) };
  const code = /^(.*?),\s*([\d,]+(?:\.\d+)?)\s*([A-Z]{3})?$/.exec(t);
  if (code) return { text: code[1].trim(), amount: Number(code[2].replace(/,/g, "")), currency: code[3] ?? fallback };
  return { text: t, amount: null, currency: null };
}
