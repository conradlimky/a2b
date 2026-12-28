"use client";
/**
 * One stop (or timed note) on the calendar: drag to move (snaps to 15 min, across days), drag the bottom edge to
 * change how long (on a touch screen press for a moment first, so a swipe scrolls), or use the keyboard: ↑/↓ moves 15 min, Shift+↑/↓ changes the length, ←/→ a day.
 */
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { MIN_DURATION, SNAP, snap } from "@/domain/calendar";
import type { Item } from "@/domain/types";
import { clock } from "@/lib/display";
import { textOn } from "@/lib/colour";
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

/** `held`: it follows the pointer; a finger gets there by staying put for HOLD_MS */
type Drag = { mode: "move" | "resize"; x: number; y: number; moved: boolean; held: boolean };
const HOLD_MS = 350;
/** px a line of the block's text takes */
const LINE = 15;

export function CalendarBlock({ item, label, start, duration, estimated, colour, ppm, colWidth, top, lane, of, editable, onMove, onOpen }: Props) {
  const t = useTranslations("calendar");
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const hold = useRef(0);
  const [ghost, setGhost] = useState<BlockMove | null>(null);
  const shown = ghost ?? { start, duration, days: 0 };
  const note = item.type === "note";
  const height = Math.max(18, shown.duration * ppm);
  // the name gets the lines the time leaves; a short block has only the name
  const lines = Math.floor((height - 4) / LINE);

  useEffect(() => {
    const el = box.current!;
    // once held, the finger moves the block and not the page (React's own touch listeners can't stop a scroll)
    const still = (e: TouchEvent) => drag.current?.held && e.preventDefault();
    el.addEventListener("touchmove", still, { passive: false });
    return () => {
      el.removeEventListener("touchmove", still);
      clearTimeout(hold.current);
    };
  }, []);
  const letGo = () => {
    clearTimeout(hold.current);
    drag.current = null;
    setGhost(null);
  };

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
    const d = { mode, x: e.clientX, y: e.clientY, moved: false, held: e.pointerType !== "touch" };
    drag.current = d;
    if (d.held) return;
    hold.current = window.setTimeout(() => {
      d.held = true;
      setGhost({ start, duration, days: 0 });
    }, HOLD_MS);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const far = Math.abs(e.clientY - d.y) + Math.abs(e.clientX - d.x);
    if (!d.held) return far > 8 ? letGo() : undefined;
    if (far > 4) d.moved = true;
    if (d.moved) setGhost(delta(e, d));
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    letGo();
    if (!d) return;
    if (!d.moved) return d.mode === "move" && !(d.held && e.pointerType === "touch") ? onOpen() : undefined;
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
      ref={box}
      role="button"
      tabIndex={0}
      data-cal-item={item.name}
      aria-label={t("block", { name: item.name, from: clock(start), to: clock(start + duration) })}
      aria-keyshortcuts={editable ? "ArrowUp ArrowDown Shift+ArrowUp Shift+ArrowDown ArrowLeft ArrowRight" : undefined}
      onKeyDown={(e) => (e.key === "Enter" ? onOpen() : key(e))}
      onPointerDown={(e) => down(e, "move")}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={letGo}
      onContextMenu={(e) => drag.current && e.preventDefault()}
      className={cn(
        "absolute overflow-hidden rounded-md px-1.5 py-0.5 text-[12px] leading-tight shadow-sm outline-offset-2 select-none",
        editable && "cursor-grab active:cursor-grabbing",
        note && "border-[1.5px] border-edge bg-surface text-ink",
        estimated && "border-2 border-dashed border-white/70",
        ghost && "z-10 opacity-90 ring-2 ring-action",
      )}
      style={{
        top: top + (shown.start - start) * ppm,
        height,
        transform: shown.days ? `translateX(${shown.days * colWidth}px)` : undefined,
        left: `calc(4px + ${lane} * (100% - 6px) / ${of})`,
        width: `calc((100% - 6px) / ${of} - 2px)`,
        ...(note ? {} : { background: colour, color: textOn(colour) }),
      }}
    >
      <span className="line-clamp-1 break-words" style={{ WebkitLineClamp: Math.max(1, lines - 1) }}>
        <span className="font-bold">{label ? `${label} · ` : ""}</span>
        <span className="font-semibold">{item.name}</span>
      </span>
      {lines > 1 && (
        <span className="block opacity-85">
          {clock(shown.start)}–{clock(shown.start + shown.duration)}
        </span>
      )}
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
