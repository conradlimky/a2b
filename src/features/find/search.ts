/** Find in this trip: every word has to be in the thing's name or details; names come before details. Pure. */
import { packingLists, shoppingLists, qtyOf, slotOf, type Slot } from "@/domain/packing";
import type { TripView } from "@/features/planner/derive";

export type Hit =
  | { kind: "day"; id: string; name: string; day: number }
  | { kind: "stop"; id: string; name: string; day: number; plan: string | null; time: string | null }
  | { kind: "booking"; id: string; name: string; start: string | null; code: string }
  | { kind: "packing"; id: string; listId: string; name: string; qty: number; slot: Slot | null; slotName: string }
  | { kind: "shopping"; id: string; listId: string; name: string; qty: number; bought: boolean }
  | { kind: "expense"; id: string; name: string; amount: number; currency: string; date: string };

/** "Café" is found by "cafe" */
const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

/** 0 = the name starts with it, 1 = a word in the name does, 2 = inside the name, 3 = only in the details; null = no match */
export function rank(words: string[], name: string, details: string): number | null {
  const n = fold(name);
  const all = `${n} ${fold(details)}`;
  if (!words.every((w) => all.includes(w))) return null;
  if (!words.every((w) => n.includes(w))) return 3;
  if (n.startsWith(words[0])) return 0;
  return n.split(/[^\p{L}\p{N}]+/u).some((x) => x.startsWith(words[0])) ? 1 : 2;
}

export function findInTrip(view: TripView, query: string, slotNames: Record<Slot, string>, limit = 30): Hit[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const b = view.bundle;
  const found: { hit: Hit; at: number }[] = [];
  const add = (hit: Hit, details = "") => {
    const at = rank(words, hit.name, details);
    // a day's title often names a stop: the stop itself comes first
    if (at != null) found.push({ hit, at: hit.kind === "day" ? at + 0.5 : at });
  };
  for (const d of view.days) {
    if (d.day.title) add({ kind: "day", id: d.day.id, name: d.day.title, day: d.n });
    d.plans.forEach((p, i) => {
      for (const it of p.items)
        // a booking's own stops are found as the booking
        if (!it.reservationId)
          add({ kind: "stop", id: it.id, name: it.name, day: d.n, plan: i ? p.plan.label : null, time: it.startTime }, `${it.notes} ${it.address}`);
    });
  }
  for (const r of b.reservations)
    add({ kind: "booking", id: r.id, name: r.title, start: r.startAt, code: r.confirmationNo }, `${r.confirmationNo} ${r.flightNo ?? ""} ${r.providerName} ${r.notes}`);
  for (const l of packingLists(b))
    for (const i of l.items) {
      const slot = slotOf(i);
      const slotName = slot ? l.slotNames?.[slot]?.trim() || slotNames[slot] : "";
      add({ kind: "packing", id: i.id, listId: l.id, name: i.text, qty: qtyOf(i), slot, slotName }, slotName);
    }
  for (const l of shoppingLists(b))
    for (const i of l.items) add({ kind: "shopping", id: i.id, listId: l.id, name: i.text, qty: qtyOf(i), bought: i.done }, i.shop ?? "");
  for (const e of b.expenses) add({ kind: "expense", id: e.id, name: e.description, amount: e.amount, currency: e.currency, date: e.date });
  return found.sort((x, y) => x.at - y.at).slice(0, limit).map((x) => x.hit);
}
