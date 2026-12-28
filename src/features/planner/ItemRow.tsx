"use client";
import type { Warning } from "@/domain/warnings";
import { RichText } from "@/components/RichText";
import { WarningChips } from "./Warnings";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, GripVertical, Lock, MapPin, StickyNote } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode, type TouchEventHandler } from "react";
import { toast } from "sonner";
import { NameInput } from "@/components/Rename";
import { useUpdateItem } from "@/data/hooks";
import type { Target } from "@/domain/item-ops";
import { visitSpan } from "@/domain/plan-ops";
import type { Item } from "@/domain/types";
import { clock } from "@/lib/display";
import { textOn } from "@/lib/colour";
import { Money } from "@/features/budget/MoneyText";
import { KIND_COLOUR } from "@/lib/kinds";
import { fmtDuration } from "@/lib/time";
import { cn } from "@/lib/utils";
import { endWords } from "@/features/triplog/describe";
import { personColour, useEditors } from "@/features/live/live-store";
import { MessageSquare } from "lucide-react";
import { useDropHint, usePlannerView, type DropData } from "./dnd";
import { RowMenu } from "./RowMenu";
import { usePlannerUi } from "./ui-store";

/** The numbered pin, identical to the one on the map. */
export function StopBadge({ label, colour, dim = false }: { label: string; colour: string; dim?: boolean }) {
  return (
    <span
      className={cn(
        "num grid h-[26px] min-w-[26px] shrink-0 place-items-center rounded-full border-2 border-white px-1 text-[12px] font-extrabold shadow-[0_1px_3px_#0005]",
        dim && "opacity-60",
      )}
      style={{ background: colour, color: textOn(colour) }}
    >
      {label}
    </span>
  );
}

interface RowProps {
  item: Item;
  label: string | undefined;
  colour: string;
  currency: string;
  warnings?: Warning[];
  target: Target;
  /** position in its plan or list, for "Move up/down" */
  index: number;
  count: number;
  editable: boolean;
}

/**
 * The draggable shell of a row. dnd-kit re-renders every `useSortable` user on each pointer move,
 * so only this shell subscribes; the row's content arrives as `children` (elements made by
 * `ItemRow`, unchanged during a drag), which React skips. Keeps 300-stop trips smooth (M12).
 */
function SortableRow({ id, name, target, editable, picked, ring, editing, className, children }: {
  id: string; name: string; target: Target; editable: boolean; picked: boolean; ring: string | null; editing: string | undefined; className: string; children: ReactNode;
}) {
  const t = useTranslations("dnd");
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id, data: { kind: "item", target } satisfies DropData, disabled: !editable });
  const hint = useDropHint();
  const line = hint?.cross && hint.overId === id ? (hint.below ? "after" : "before") : null;
  const { hover } = usePlannerUi.getState();
  // touch drags start from a long press anywhere on the row; mouse and keyboard use the grip
  const { onTouchStart, ...grip } = listeners ?? {};
  return (
    <li
      ref={setNodeRef}
      onTouchStart={editable ? (onTouchStart as TouchEventHandler<HTMLLIElement>) : undefined}
      style={{ transform: CSS.Translate.toString(transform), transition, ...(ring && { boxShadow: `0 0 0 2px ${ring}` }) }}
      data-item={id}
      data-editing={editing}
      onMouseEnter={() => hover(id)}
      onMouseLeave={() => hover(null)}
      className={cn(
        className,
        isDragging && "opacity-40",
        editable && "pointer-coarse:select-none [-webkit-touch-callout:none]",
        line === "before" && "before:absolute before:inset-x-2 before:-top-px before:h-0.5 before:rounded before:bg-action",
        line === "after" && "after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded after:bg-action",
      )}
    >
      {editable ? (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...grip}
          aria-label={t("handle", { name })}
          className="-my-1 grid w-6 shrink-0 cursor-grab touch-none place-items-center rounded text-mute opacity-40 outline-none group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-action active:cursor-grabbing"
        >
          {picked ? <Check className="size-4 text-action" /> : <GripVertical className="size-4" />}
        </button>
      ) : (
        <span aria-hidden className="w-1" />
      )}
      {children}
    </li>
  );
}

export function ItemRow({ item, label, colour, currency, warnings, target, index, count, editable }: RowProps) {
  const t = useTranslations();
  const hovered = usePlannerUi((s) => s.hoveredId === item.id);
  const selected = usePlannerUi((s) => s.selectedId === item.id);
  const picked = usePlannerUi((s) => s.multi.includes(item.id));
  const { openDetails, toggleMulti } = usePlannerUi.getState();
  const span = visitSpan(item);
  const isNote = item.type === "note";
  const [naming, setNaming] = useState(false);
  const { view } = usePlannerView();
  const update = useUpdateItem(view.bundle.trip.id);
  const booking = item.reservationId ? view.bundle.reservations.find((r) => r.id === item.reservationId) : null;
  const role = booking && item.reservationRole ? endWords(booking.type)[item.reservationRole === "start" ? 0 : 1] : null;
  const editors = useEditors(item.id);
  const ring = editors[0] ? personColour(editors[0].userId) : null;
  const comments = view.bundle.comments.filter((c) => c.itemId === item.id).length;
  return (
    <SortableRow
      id={item.id}
      name={item.name}
      target={target}
      editable={editable}
      picked={picked}
      ring={ring}
      editing={editors.map((p) => p.name).join(",") || undefined}
      className={cn(
        "group relative flex gap-2 rounded-[10px] border border-transparent py-2 pr-1 pl-0.5 transition-colors",
        hovered && "bg-sunk",
        selected && "border-action bg-sunk",
        picked && "border-action/60 bg-action/10",
      )}
    >
      {label ? (
        <StopBadge label={label} colour={colour} />
      ) : (
        <StickyNote aria-hidden className="mt-0.5 size-[18px] shrink-0 text-mute" />
      )}
      <div className="min-w-0 flex-1">
        {naming ? (
          <NameInput name={item.name} max={200} onSave={(name) => update.mutate({ id: item.id, patch: { name } }, { onError: (e) => toast.error(e.message) })} onClose={() => setNaming(false)} />
        ) : (
        <button
          type="button"
          data-name
          onClick={(e) => {
            if (editable && (e.metaKey || e.ctrlKey || e.shiftKey)) toggleMulti(item.id);
            else openDetails(item.id);
          }}
          aria-haspopup="dialog"
          className={cn(
            "max-w-full text-left leading-snug font-semibold outline-none hover:underline focus-visible:underline",
            isNote && "font-normal text-mute",
          )}
        >
          {item.name}
        </button>
        )}
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px] text-mute">
          {role && <span className="font-semibold text-violet">{t(`triplog.role.${role}`)}</span>}
          {comments > 0 && (
            <span className="inline-flex items-center gap-0.5" aria-label={t("comments.count", { n: comments })}>
              <MessageSquare aria-hidden className="size-3.5" />
              <span aria-hidden className="num">{comments}</span>
            </span>
          )}
          {span && (
            <span className="num font-medium text-ink" title={span.assumed ? t("planner.assumedLength") : undefined}>
              {clock(span.start)}
              {span.end != null ? `–${clock(span.end)}` : ""}
            </span>
          )}
          {!span && item.durationMinutes ? <span>{fmtDuration(item.durationMinutes)}</span> : null}
          {item.type === "place" && (
            <span className="inline-flex items-center gap-1">
              <i aria-hidden className="size-2 rounded-full" style={{ background: KIND_COLOUR[item.kind] }} />
              {t(`kinds.${item.kind}`)}
            </span>
          )}
          {item.cost ? <Money amount={item.cost} currency={item.costCurrency ?? currency} /> : null}
          {item.bookingStatus === "todo" && (
            <span className="rounded bg-warnbg px-1.5 font-semibold text-warn">{t("planner.toBook")}</span>
          )}
          {item.bookingStatus === "booked" && (
            <span className="font-semibold text-[#2b8a3e]">✓ {t("planner.booked")}</span>
          )}
          {item.locked && <Lock aria-label={t("planner.locked")} className="size-3.5" />}
          {item.approx && <MapPin aria-hidden className="size-3.5 opacity-60" />}
          <WarningChips warnings={warnings} />
        </div>
        {item.notes && !isNote && <p className="mt-1 line-clamp-2 text-[13px] text-mute"><RichText text={item.notes} inline /></p>}
      </div>
      {ring && (
        <span aria-hidden className="absolute -top-2 right-2 rounded px-1.5 text-[11px] leading-4 font-bold text-white" style={{ background: ring }}>
          {editors.map((p) => p.name).join(", ")}
        </span>
      )}
      {editable && <RowMenu item={item} target={target} index={index} count={count} picked={picked} onRename={() => setNaming(true)} />}
    </SortableRow>
  );
}
