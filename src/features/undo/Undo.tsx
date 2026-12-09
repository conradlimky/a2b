"use client";
/** Undo / Redo for itinerary edits: buttons, ⌘/Ctrl+Z and ⇧⌘Z / Ctrl+Y, and an "Undo" toast (D55). */
import { useQueryClient } from "@tanstack/react-query";
import { Redo2, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { keys, useTripMutation } from "@/data/hooks";
import { repository } from "@/data/index";
import { useUndoStore, type UndoEntry } from "@/data/undo-store";
import { applyRestore, restore, type Restore } from "@/domain/undo";
import type { TripBundle } from "@/domain/types";

async function write(tripId: string, r: Restore) {
  const repo = repository();
  for (const id of r.remove) await repo.deleteItem(tripId, id);
  for (const item of r.add) await repo.addItem(item);
  if (r.place.length) await repo.updateItems(tripId, r.place);
  if (r.patch.length) await repo.updateItems(tripId, r.patch);
}

export function useUndo(tripId: string) {
  const qc = useQueryClient();
  const t = useTranslations("undo");
  const m = useTripMutation<Restore>(tripId, (r) => write(tripId, r), (b, r) => ({ ...b, items: applyRestore(b.items, r) }));
  const canUndo = useUndoStore((s) => s.past.some((e) => e.tripId === tripId));
  const canRedo = useUndoStore((s) => s.future.some((e) => e.tripId === tripId));
  const label = (e: UndoEntry) => t(`labels.${e.label.key}`, e.label.values ?? {});

  const run = useCallback(
    (from: "past" | "future") => {
      const b = qc.getQueryData<TripBundle>(keys.trip(tripId));
      const e = b && useUndoStore.getState().shift(tripId, from);
      if (!b || !e) return;
      const r = restore(b.items, e.changes, from === "past" ? "before" : "after");
      m.mutate(r, {
        onSuccess: () => toast(from === "past" ? t("undone", { what: label(e) }) : t("redone", { what: label(e) })),
        onError: (err) => {
          useUndoStore.getState().unshift(e, from);
          toast.error(t("failed", { message: err.message }));
        },
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qc, tripId, m.mutate, t],
  );
  return { undo: () => run("past"), redo: () => run("future"), canUndo, canRedo, label };
}

const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

export function UndoBar({ tripId }: { tripId: string }) {
  const t = useTranslations("undo");
  const { undo, redo, canUndo, canRedo, label } = useUndo(tripId);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || typing(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) undo();
      else if ((k === "z" && e.shiftKey) || k === "y") redo();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // offer Undo right after a move, delete or optimise
  useEffect(
    () =>
      useUndoStore.subscribe((s, prev) => {
        const e = s.last;
        if (!e || e === prev.last || e.tripId !== tripId || !e.label.toast) return;
        toast(label(e), { id: "a2b-undo", action: { label: t("undo"), onClick: () => undo() } });
      }),
    [tripId, undo, label, t],
  );

  return (
    <div className="flex shrink-0 items-center">
      <Button variant="ghost" size="icon" className="size-11" aria-label={t("undo")} title={t("undoHint")} disabled={!canUndo} onClick={undo}>
        <Undo2 />
      </Button>
      <Button variant="ghost" size="icon" className="size-11" aria-label={t("redo")} title={t("redoHint")} disabled={!canRedo} onClick={redo}>
        <Redo2 />
      </Button>
    </div>
  );
}
