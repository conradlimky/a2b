"use client";
/**
 * A list people put in their own order: drag the grip with a mouse, press and hold a row on a
 * touch screen, or Space and the arrow keys. Use it for every list with a hand-made order; lists
 * ordered by date, place or size keep that order. The itinerary, with drops between days, has its own (planner/dnd.tsx).
 */
import { closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, type ComponentProps, type ReactNode, type TouchEventHandler } from "react";
import { LONG_PRESS_MS } from "@/lib/touch";
import { cn } from "@/lib/utils";

interface ListProps {
  rows: { id: string; name: string }[];
  /** the row's new neighbours: null = it's now first or last */
  onMove: (id: string, before: string | null, after: string | null) => void;
  className?: string;
  children: ReactNode;
}

export function SortableList({ rows, onMove, className, children }: ListProps) {
  const t = useTranslations("sort");
  const id = useId();
  const picked = useRef(false);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: LONG_PRESS_MS, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = rows.map((r) => r.id);
  const at = (x: unknown) => ({ name: rows.find((r) => r.id === x)?.name ?? "", n: ids.indexOf(String(x)) + 1, total: ids.length });
  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        screenReaderInstructions: { draggable: t("instructions") },
        announcements: {
          onDragStart: ({ active }) => {
            picked.current = true;
            return t("picked", at(active.id));
          },
          onDragOver: ({ active, over }) => {
            // the first "over" is the row's own place, and would drown out "Picked up"
            const first = picked.current && over?.id === active.id;
            picked.current = false;
            return over && !first ? t("over", { ...at(over.id), name: at(active.id).name }) : undefined;
          },
          onDragEnd: ({ active, over }) => (over ? t("dropped", { ...at(over.id), name: at(active.id).name }) : t("cancelled")),
          onDragCancel: () => t("cancelled"),
        },
      }}
      onDragStart={(e) => {
        if (typeof TouchEvent !== "undefined" && e.activatorEvent instanceof TouchEvent) navigator.vibrate?.(12);
      }}
      onDragEnd={({ active, over }) => {
        if (!over || over.id === active.id) return;
        const to = ids.indexOf(String(over.id));
        const rest = ids.filter((x) => x !== active.id);
        onMove(String(active.id), rest[to - 1] ?? null, rest[to] ?? null);
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className={className}>{children}</ul>
      </SortableContext>
    </DndContext>
  );
}

/** One row; `editable` false = no grip, nothing moves. */
export function SortableRow({ id, name, editable, className, children, ...li }: { id: string; name: string; editable: boolean } & Omit<ComponentProps<"li">, "id">) {
  const t = useTranslations("sort");
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id, disabled: !editable });
  const { onTouchStart, ...grip } = listeners ?? {};
  return (
    <li
      {...li}
      data-row={id}
      ref={setNodeRef}
      onTouchStart={editable ? (onTouchStart as TouchEventHandler<HTMLLIElement>) : undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(className, editable && "pointer-coarse:select-none [-webkit-touch-callout:none]", isDragging && "relative z-10 rounded-lg bg-surface shadow-lg")}
    >
      {editable && (
        <button type="button" ref={setActivatorNodeRef} {...attributes} {...grip} aria-label={t("handle", { name })} className="-ml-2 grid min-h-10 w-6 shrink-0 cursor-grab place-items-center rounded text-mute hover:text-ink active:cursor-grabbing">
          <GripVertical aria-hidden className="size-4" />
        </button>
      )}
      {children}
    </li>
  );
}
