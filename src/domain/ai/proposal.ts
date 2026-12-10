/**
 * Tool calls → a proposal the travellers review (M9 diff-and-approve). Building it resolves place
 * names through the places provider (injected); applying it is pure and shared by the optimistic
 * cache update and the backend writes.
 */
import { bySortKey, keyBetween } from "@/lib/order";
import { parseHM } from "@/lib/time";
import type { LatLng } from "@/lib/geo";
import type { AiToolCall } from "@/providers/ai";
import { buildPlaceItem, type NewPlace } from "../item-ops";
import { applyItemUpdates, buildPlan, type ItemUpdate } from "../plan-ops";
import type { DayPlan, Item, TripBundle } from "../types";
import { checkCall, type StopInput } from "./tools";

export interface PlannedStop {
  place: NewPlace;
  start: string | null;
  minutes: number | null;
}

export type Change =
  | ({ kind: "add"; dayId: string; planId: string; note: string } & PlannedStop)
  | { kind: "plan"; dayId: string; title: string; stops: PlannedStop[] }
  | { kind: "move"; itemId: string; dayId: string; planId: string }
  | { kind: "remove"; itemId: string }
  | { kind: "time"; itemId: string; start: string; minutes: number | null };

/** A call that couldn't become a change: message key under "assistant.skip" and its values. */
export interface Skip {
  key: "badCall" | "noDay" | "noPlan" | "noStop" | "notFound" | "locked" | "already";
  values?: Record<string, string>;
}

export interface Proposal {
  changes: Change[];
  skipped: Skip[];
}

export type Resolve = (query: string, near: LatLng | null) => Promise<NewPlace | null>;

const daysInOrder = (b: TripBundle) => bySortKey(b.days);

function dayCentre(b: TripBundle, dayId: string): LatLng | null {
  const plans = new Set(b.plans.filter((p) => p.dayId === dayId).map((p) => p.id));
  const pts = b.items.filter((i) => plans.has(i.dayPlanId) && i.lat != null && i.lng != null);
  if (!pts.length) return b.trip.center;
  return { lat: pts.reduce((s, i) => s + i.lat!, 0) / pts.length, lng: pts.reduce((s, i) => s + i.lng!, 0) / pts.length };
}

export async function buildProposal(b: TripBundle, calls: AiToolCall[], refs: Map<string, string>, resolve: Resolve): Promise<Proposal> {
  const changes: Change[] = [];
  const skipped: Skip[] = [];
  const days = daysInOrder(b);
  const item = (ref: string) => b.items.find((i) => i.id === refs.get(ref)) ?? null;
  const place = async (s: StopInput, dayId: string): Promise<PlannedStop | null> => {
    const p = await resolve(s.query, dayCentre(b, dayId)).catch(() => null);
    if (!p) skipped.push({ key: "notFound", values: { query: s.query } });
    return p ? { place: p, start: s.start, minutes: s.minutes } : null;
  };
  for (const raw of calls) {
    const c = checkCall(raw);
    if (!c) {
      skipped.push({ key: "badCall", values: { tool: raw.tool } });
      continue;
    }
    const day = "day" in c ? days[c.day - 1] : null;
    if ("day" in c && !day) {
      skipped.push({ key: "noDay", values: { n: String(c.day) } });
      continue;
    }
    switch (c.tool) {
      case "add_stop": {
        const plan = b.plans.find((p) => p.dayId === day!.id && p.label === c.plan);
        if (!plan) {
          skipped.push({ key: "noPlan", values: { plan: c.plan } });
          break;
        }
        const s = await place(c.stop, day!.id);
        if (s) changes.push({ kind: "add", dayId: day!.id, planId: plan.id, note: c.note, ...s });
        break;
      }
      case "create_plan": {
        const stops = (await Promise.all(c.stops.map((s) => place(s, day!.id)))).filter((s): s is PlannedStop => !!s);
        if (stops.length) changes.push({ kind: "plan", dayId: day!.id, title: c.title, stops });
        break;
      }
      default: {
        const it = item(c.stop);
        if (!it) {
          skipped.push({ key: "noStop", values: { stop: c.stop } });
          break;
        }
        if (it.locked || it.reservationId) {
          skipped.push({ key: "locked", values: { name: it.name } });
          break;
        }
        if (c.tool === "remove_stop") changes.push({ kind: "remove", itemId: it.id });
        else if (c.tool === "set_time") changes.push({ kind: "time", itemId: it.id, start: c.start, minutes: c.minutes });
        else {
          const plan = b.plans.find((p) => p.dayId === day!.id && p.label === c.plan);
          if (!plan) skipped.push({ key: "noPlan", values: { plan: c.plan } });
          else changes.push({ kind: "move", itemId: it.id, dayId: day!.id, planId: plan.id });
        }
      }
    }
  }
  return { changes, skipped };
}

// ---------- applying ----------

export interface ProposalOps {
  plans: DayPlan[];
  add: Item[];
  update: ItemUpdate[];
  remove: string[];
}

/** Sort key that puts a stop starting at `start` among a plan's timed stops (else at the end). */
function keyAtTime(b: TripBundle, planId: string, start: string | null, except?: string): string {
  const items = bySortKey(b.items.filter((i) => i.dayPlanId === planId && i.id !== except));
  const t = parseHM(start);
  const k = t == null ? -1 : items.findIndex((i) => (parseHM(i.startTime) ?? -1) > t);
  if (k < 0) return keyBetween(items.at(-1)?.sortKey ?? null, null);
  return keyBetween(items[k - 1]?.sortKey ?? null, items[k].sortKey);
}

export function applyOps(b: TripBundle, ops: ProposalOps): TripBundle {
  const gone = new Set(ops.remove);
  const next = applyItemUpdates({ ...b, plans: [...b.plans, ...ops.plans], items: [...b.items, ...ops.add] }, ops.update);
  return { ...next, items: next.items.filter((i) => !gone.has(i.id)) };
}

/** The concrete plans and item writes for a proposal (ids from `newId`). */
export function proposalOps(b: TripBundle, p: Proposal, newId: () => string): ProposalOps {
  const ops: ProposalOps = { plans: [], add: [], update: [], remove: [] };
  let w = b;
  const addStop = (planId: string, s: PlannedStop, note = "") => {
    const it: Item = {
      ...buildPlaceItem(w, { dayPlanId: planId }, s.place, newId()),
      startTime: s.start,
      durationMinutes: s.minutes,
      notes: note,
      sortKey: keyAtTime(w, planId, s.start),
    };
    ops.add.push(it);
    w = applyOps(w, { plans: [], add: [it], update: [], remove: [] });
  };
  const patch = (u: ItemUpdate) => {
    const prev = ops.update.find((x) => x.id === u.id);
    if (prev) prev.patch = { ...prev.patch, ...u.patch };
    else ops.update.push(u);
    w = applyItemUpdates(w, [u]);
  };
  for (const c of p.changes) {
    if (c.kind === "add") addStop(c.planId, c, c.note);
    else if (c.kind === "plan") {
      const plan = buildPlan(w, c.dayId, newId(), c.title);
      ops.plans.push(plan);
      w = { ...w, plans: [...w.plans, plan] };
      for (const s of c.stops) addStop(plan.id, s);
    } else if (c.kind === "remove") {
      if (!ops.remove.includes(c.itemId)) ops.remove.push(c.itemId);
    } else if (c.kind === "move") {
      const it = w.items.find((i) => i.id === c.itemId)!;
      patch({ id: c.itemId, patch: { dayPlanId: c.planId, sortKey: keyAtTime(w, c.planId, it.startTime, it.id) } });
    } else {
      const it = w.items.find((i) => i.id === c.itemId)!;
      patch({
        id: c.itemId,
        patch: { startTime: c.start, ...(c.minutes ? { durationMinutes: c.minutes } : {}), sortKey: keyAtTime(w, it.dayPlanId, c.start, it.id) },
      });
    }
  }
  return ops;
}
