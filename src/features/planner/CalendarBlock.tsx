"use client";
/**
 * One stop (or timed note) on the calendar: drag to move (snaps to 15 min, across days), drag the bottom edge to
 * change how long, or use the keyboard: ↑/↓ moves 15 min, Shift+↑/↓ changes the length, ←/→ a day.
 */
import { useTranslations } from "next-intl";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { MIN_DURATION, SNAP, snap } from "@/domain/calendar";
import type { Item } from "@/domain/types";
import { textOn } from "@/lib/colour";
import { fmtHM } from "@/lib/time";
import { cn } from "@/lib/utils";

export interface BlockMove {
  start: number;
  duration: number;
  /** columns to the right (negative: left) */
  days: number;
}

interface Props {
  item: Item;
  label: string | undefined;
  start: number;
  duration: number;
  estimated: boolean;
  colour: string;
  /** px per minute, and the column width for day moves */
  ppm: number;
  colWidth: number;
  top: number;
  /** which of `of` side-by-side places it takes when times overlap */
  lane: number;
  of: number;
  editable: boolean;
  onMove: (m: BlockMove) => void;
  onOpen: () => void;
}

type Drag = { mode: "move" | "resize"; x: number; y: number; moved: boolean };

export function CalendarBlock({ item, label, start, duration, estimated, colour, ppm, colWidth, top, lane, of, editable, onMove, onOpen }: Props) {
  const t = useTranslations("calendar");
  const drag = useRef<Drag | null>(null);
  const [ghost, setGhost] = useState<BlockMove | null>(null);
  const shown = ghost ?? { start, duration, days: 0 };
  const note = item.type === "note";

  const delta = (e: PointerEvent, d: Drag): BlockMove => {
    const dm = snap((e.clientY - d.y) / ppm);
    return d.mode === "move"
      ? { start: start + dm, duration, days: Math.round((e.clientX - d.x) / colWidth) }
      : { start, duration: Math.max(MIN_DURATION, duration + dm), days: 0 };
  };
  const down = (e: PointerEvent, mode: Drag["mode"]) => {
    if (!editable || e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, x: e.clientX, y: e.clientY, moved: false };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (Math.abs(e.clientY - d.y) + Math.abs(e.clientX - d.x) > 4) d.moved = true;
    if (d.moved) setGhost(delta(e, d));
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setGhost(null);
    if (!d) return;
    if (!d.moved) return d.mode === "move" ? onOpen() : undefined;
    const m = delta(e, d);
    if (m.start !== start || m.duration !== duration || m.days !== 0) onMove(m);
  };
  const key = (e: KeyboardEvent) => {
    if (!editable) return;
    const k = e.key;
    let m: BlockMove | null = null;
    if (k === "ArrowUp" || k === "ArrowDown") {
      const s = k === "ArrowUp" ? -SNAP : SNAP;
      m = e.shiftKey ? { start, duration: Math.max(MIN_DURATION, duration + s), days: 0 } : { start: start + s, duration, days: 0 };
    } else if (k === "ArrowLeft" || k === "ArrowRight") m = { start, duration, days: k === "ArrowLeft" ? -1 : 1 };
    if (!m) return;
    e.preventDefault();
    onMove(m);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      data-cal-item={item.name}
      aria-label={t("block", { name: item.name, from: fmtHM(start), to: fmtHM(start + duration) })}
      aria-keyshortcuts={editable ? "ArrowUp ArrowDown Shift+ArrowUp Shift+ArrowDown ArrowLeft ArrowRight" : undefined}
      onKeyDown={(e) => (e.key === "Enter" ? onOpen() : key(e))}
      onPointerDown={(e) => down(e, "move")}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        drag.current = null;
        setGhost(null);
      }}
      className={cn(
        "absolute touch-none overflow-hidden rounded-md px-1.5 py-0.5 text-[12px] leading-tight shadow-sm outline-offset-2 select-none",
        editable && "cursor-grab active:cursor-grabbing",
        note && "border-[1.5px] border-edge bg-surface text-ink",
        estimated && "border-2 border-dashed border-white/70",
        ghost && "z-10 opacity-90 ring-2 ring-action",
      )}
      style={{
        top: top + (shown.start - start) * ppm,
        height: Math.max(18, shown.duration * ppm),
        transform: shown.days ? `translateX(${shown.days * colWidth}px)` : undefined,
        left: `calc(4px + ${lane} * (100% - 6px) / ${of})`,
        width: `calc((100% - 6px) / ${of} - 2px)`,
        ...(note ? {} : { background: colour, color: textOn(colour) }),
      }}
    >
      <span className="font-bold">{label ? `${label} · ` : ""}</span>
      <span className="font-semibold">{item.name}</span>
      <span className="block opacity-85">
        {fmtHM(shown.start)}–{fmtHM(shown.start + shown.duration)}
      </span>
      {editable && (
        <span
          aria-hidden
          onPointerDown={(e) => down(e, "resize")}
          className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize"
        />
      )}
    </div>
  );
}
