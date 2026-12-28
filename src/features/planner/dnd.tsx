"use client";
/**
 * Drag and drop for the itinerary (dnd-kit): reorder within a plan or list, move between days,
 * plans and lists, or drop on a day chip. Dragging a selected item moves the whole selection.
 * Keyboard: Space picks up, arrows move, Space drops, Escape cancels; the row menu's
 * "Move to" is the non-drag alternative.
 */
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useTranslations } from "next-intl";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { usePlaceItems } from "@/data/planner-hooks";
import type { Target } from "@/domain/item-ops";
import { sameTarget, targetOf, type ItemUpdate } from "@/domain/plan-ops";
import type { Item } from "@/domain/types";
import { bySortKey } from "@/lib/order";
import { LONG_PRESS_MS } from "@/lib/touch";
import type { TripView } from "./derive";
import { findTarget, moveTargets, type MoveTarget } from "./targets";
import { usePlannerUi } from "./ui-store";

export type DropData =
  | { kind: "item"; target: Target }
  | { kind: "container"; target: Target };

interface Hint {
  overId: string;
  below: boolean;
  /** the drop is into another plan or list (no sortable animation there, so draw a line) */
  cross: boolean;
}
const HintContext = createContext<Hint | null>(null);
export const useDropHint = () => useContext(HintContext);

/** The trip view and its "Move to" targets, for rows and menus deep in the itinerary. */
const ViewContext = createContext<{ view: TripView; targets: MoveTarget[] } | null>(null);
export function usePlannerView() {
  const v = useContext(ViewContext);
  if (!v) throw new Error("usePlannerView outside <PlannerDnd>");
  return v;
}

/**
 * Day chips are sticky, so dnd-kit's scroll-adjusted rects are wrong for them: test them against
 * their live position first. Otherwise item droppables win over the plan or list they sit in.
 */
const collision: CollisionDetection = (args) => {
  const p = args.pointerCoordinates;
  if (p)
    for (const c of args.droppableContainers) {
      if (!String(c.id).startsWith("c:chip:") || c.disabled) continue;
      const r = c.node.current?.getBoundingClientRect();
      if (r && p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom) return [{ id: c.id }];
    }
  const hits = pointerWithin(args);
  const kind = (id: unknown) => args.droppableContainers.find((c) => c.id === id)?.data.current?.kind;
  const items = hits.filter((h) => kind(h.id) === "item");
  if (items.length) return items;
  if (hits.length) return hits;
  return closestCenter(args);
};

const below = (e: DragOverEvent | DragEndEvent) => {
  const r = e.active.rect.current.translated;
  const o = e.over?.rect;
  return !!r && !!o && r.top + r.height / 2 > o.top + o.height / 2;
};

/** Undo state: where each moved item was. */
const snapshot = (items: Item[], ids: string[]): ItemUpdate[] =>
  ids.flatMap((id) => {
    const i = items.find((x) => x.id === id);
    return i ? [{ id, patch: { dayPlanId: i.dayPlanId, sortKey: i.sortKey } }] : [];
  });

export function PlannerDnd({ view, children }: { view: TripView; children: ReactNode }) {
  const t = useTranslations("dnd");
  const tp = useTranslations("places");
  const tripId = view.bundle.trip.id;
  const placer = usePlaceItems(tripId);
  const [active, setActive] = useState<{ ids: string[]; item: Item } | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  const sensors = useSensors(
    // mouse and pen: the grip, after 6 px; touch: press and hold the row (a swipe still scrolls) (D93)
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: LONG_PRESS_MS, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const items = view.bundle.items;
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const targets = useMemo(
    () => moveTargets(view, (n, plan) => (plan ? tp("dayPlanTarget", { n, label: plan }) : tp("dayTarget", { n }))),
    [view, tp],
  );
  const ctx = useMemo(() => ({ view, targets }), [view, targets]);
  const nameOf = (id: unknown) => {
    const k = String(id).replace(/^c:(chip:)?/, "");
    return byId.get(k)?.name ?? targets.find((x) => x.key === k)?.label ?? "";
  };

  const announcements: Announcements = {
    onDragStart: ({ active: a }) => t("picked", { name: nameOf(a.id) }),
    onDragOver: ({ active: a, over }) => (over ? t("over", { name: nameOf(a.id), target: nameOf(over.id) }) : t("outside")),
    onDragEnd: ({ active: a, over }) => (over ? t("dropped", { name: nameOf(a.id), target: nameOf(over.id) }) : t("cancelled")),
    onDragCancel: () => t("cancelled"),
  };

  function end(e: DragEndEvent) {
    const a = active;
    setActive(null);
    setHint(null);
    const data = e.over?.data.current as DropData | undefined;
    if (!a || !e.over || !data || a.ids.includes(String(e.over.id))) return;
    let index = Number.MAX_SAFE_INTEGER;
    if (data.kind === "item") {
      const list = bySortKey(items.filter((i) => sameTarget(targetOf(i), data.target)));
      const overIdx = list.findIndex((i) => i.id === e.over!.id);
      const activeIdx = list.findIndex((i) => i.id === a.item.id);
      const moving = new Set(a.ids);
      const before = list.slice(0, overIdx).filter((i) => !moving.has(i.id)).length;
      index = before + ((activeIdx >= 0 ? activeIdx < overIdx : below(e)) ? 1 : 0);
    }
    const undo = snapshot(items, a.ids);
    const label = findTarget(targets, data.target)?.label ?? "";
    usePlannerUi.getState().setMulti([]);
    placer.place(a.ids, data.target, index, {
      onSuccess: () => {
        if (sameTarget(targetOf(a.item), data.target) && a.ids.length === 1) return;
        toast.success(t("moved", { count: a.ids.length, target: label }), {
          action: { label: t("undo"), onClick: () => placer.mutate(undo) },
        });
      },
      onError: (err) => toast.error(err.message),
    });
  }

  function track(e: DragOverEvent) {
    const data = e.over?.data.current as DropData | undefined;
    if (!e.over || !data || !active) return setHint(null);
    const next = { overId: String(e.over.id), below: below(e), cross: !sameTarget(targetOf(active.item), data.target) };
    setHint((h) => (h && h.overId === next.overId && h.below === next.below && h.cross === next.cross ? h : next));
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      // scroll only near the very edges, so the sticky day chips stay usable as drop targets
      autoScroll={{ threshold: { x: 0, y: 0.05 } }}
      accessibility={{ announcements, screenReaderInstructions: { draggable: t("instructions") } }}
      onDragStart={(e) => {
        if (typeof TouchEvent !== "undefined" && e.activatorEvent instanceof TouchEvent) navigator.vibrate?.(12);
        const id = String(e.active.id);
        const multi = usePlannerUi.getState().multi;
        const item = byId.get(id);
        if (item) setActive({ ids: multi.includes(id) ? multi : [id], item });
      }}
      onDragOver={track}
      onDragMove={track}
      onDragEnd={end}
      onDragCancel={() => {
        setActive(null);
        setHint(null);
      }}
    >
      <ViewContext.Provider value={ctx}>
        <HintContext.Provider value={hint}>{children}</HintContext.Provider>
      </ViewContext.Provider>
      <DragOverlay dropAnimation={null}>
        {active && (
          <div className="flex max-w-xs items-center gap-2 rounded-lg border border-action bg-surface px-3 py-2 text-[14px] font-semibold shadow-lg">
            <span className="truncate">{active.item.name}</span>
            {active.ids.length > 1 && (
              <span className="num rounded-full bg-action px-1.5 text-[12px] text-white">+{active.ids.length - 1}</span>
            )}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

/** A plan (or a day chip, `chip` = true) that accepts drops at its end. */
export function useDropTarget(target: Target, disabled = false, chip = false) {
  const key = `p:${target.dayPlanId}`;
  return useDroppable({ id: `c:${chip ? "chip:" : ""}${key}`, data: { kind: "container", target } satisfies DropData, disabled });
}
