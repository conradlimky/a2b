/** The packed suitcase (M24): compartments, counts, and which list is the packing list. Pure. */
import { bySortKey } from "@/lib/order";
import type { Checklist, ChecklistItem, TripBundle } from "./types";

/** four packing cubes, the lid's pocket, two bags, whatever lies between them, and what you carry on board */
export const SLOTS = ["A", "B", "C", "D", "pocket", "shoes", "wash", "loose", "hand"] as const;
export type Slot = (typeof SLOTS)[number];
export const isSlot = (s: unknown): s is Slot => SLOTS.includes(s as Slot);

/** a list's name says what it's for before its kind does ("To buy" made as a packing list is for shopping) */
const purpose = (c: Checklist) => (/\bpack/i.test(c.title) ? "packing" : /\b(buy|shopping)\b/i.test(c.title) ? "shopping" : c.kind);
export const packingLists = (b: TripBundle): Checklist[] => bySortKey(b.checklists).filter((c) => purpose(c) === "packing");
export const shoppingLists = (b: TripBundle): Checklist[] => bySortKey(b.checklists).filter((c) => purpose(c) === "shopping");

export const qtyOf = (i: ChecklistItem) => i.qty ?? 1;
/** where it's packed; ticked off with no compartment = loose in the case; null = not packed yet */
export const slotOf = (i: ChecklistItem): Slot | null => (!i.done ? null : isSlot(i.slot) ? i.slot : "loose");
/** taken out, a thing keeps the place it came from, so ticking it off again puts it back there */
export const packedInto = (slot: Slot | null) => (slot ? { done: true, slot } : { done: false });
/** where a thing goes when it's ticked off */
export const homeOf = (i: ChecklistItem): Slot => (isSlot(i.slot) ? i.slot : "loose");

/** what's in each compartment, and under null what's still to pack */
export function contents(items: ChecklistItem[]): Map<Slot | null, ChecklistItem[]> {
  const out = new Map<Slot | null, ChecklistItem[]>([[null, []], ...SLOTS.map((s) => [s, [] as ChecklistItem[]] as const)]);
  for (const i of bySortKey(items)) out.get(slotOf(i))!.push(i);
  return out;
}

/** "3 T-shirts", "3x socks", "Socks x3" → a count and a name; "20 L backpack" and "100 ml gel" are names */
export function parseCount(text: string): { text: string; qty: number } {
  const t = text.trim();
  const front = /^(\d{1,2})\s*(?:[x×]\s*|\s)(?!(?:l|ml|cl|g|kg|cm|mm|m|km|w|v|mah|gb|tb|in|inch|day|days|night|nights|h|min|%|[x×])\b)(\D.*)$/i.exec(t);
  const back = /^(.*\D)\s*[x×]\s*(\d{1,2})$/i.exec(t);
  const [qty, name] = front ? [Number(front[1]), front[2]] : back ? [Number(back[2]), back[1]] : [1, t];
  return qty >= 1 && name.trim() ? { qty, text: name.trim() } : { qty: 1, text: t };
}
