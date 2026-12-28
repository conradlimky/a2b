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
import { UNDO_MS, useUndoStore, type UndoEntry } from "@/data/undo-store";
import { applyTripRestore, restoreTrip, type TripRestore } from "@/domain/undo-trip";
import type { TripBundle } from "@/domain/types";

/** Bookings and plans before their items; removals of whole plans and bookings last. */
async function write(tripId: string, r: TripRestore) {
  const repo = repository();
  for (const x of r.bookings) await repo.saveReservation(x.r, { add: x.add, update: [], remove: [] });
  for (const p of r.plansAdd) await repo.addPlan(p);
  for (const id of r.items.remove) await repo.deleteItem(tripId, id);
  for (const item of r.items.add) await repo.addItem(item);
  if (r.items.place.length) await repo.updateItems(tripId, r.items.place);
  if (r.items.patch.length) await repo.updateItems(tripId, r.items.patch);
  for (const id of r.promote) await repo.promotePlan(tripId, id);
  for (const x of r.planPatch) await repo.updatePlan(tripId, x.id, x.patch);
  for (const x of r.dayPatch) await repo.updateDay(tripId, x.id, x.patch);
  for (const id of r.plansRemove) await repo.deletePlan(tripId, id);
  for (const id of r.bookingsRemove) await repo.deleteReservation(tripId, id);
  for (const x of r.thingsSave) await repo.saveChecklistItem(tripId, x.checklistId, x.item);
  for (const id of r.thingsRemove) await repo.deleteChecklistItem(tripId, id);
  for (const e of r.expensesSave) await repo.saveExpense(e);
  for (const id of r.expensesRemove) await repo.deleteExpense(tripId, id);
}

export function useUndo(tripId: string) {
  const qc = useQueryClient();
  const t = useTranslations("undo");
  const m = useTripMutation<TripRestore>(tripId, (r) => write(tripId, r), applyTripRestore);
  const canUndo = useUndoStore((s) => s.past.some((e) => e.tripId === tripId));
  const canRedo = useUndoStore((s) => s.future.some((e) => e.tripId === tripId));
  const label = (e: UndoEntry) => t(`labels.${e.label.key}`, e.label.values ?? {});

  const run = useCallback(
    (from: "past" | "future") => {
      const b = qc.getQueryData<TripBundle>(keys.trip(tripId));
      const e = b && useUndoStore.getState().shift(tripId, from);
      if (!b || !e) return;
      const r = restoreTrip(b, e.changes, from === "past" ? "before" : "after");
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
        toast(label(e), { id: "a2b-undo", duration: UNDO_MS, action: { label: t("undo"), onClick: () => undo() } });
      }),
    [tripId, undo, label, t],
  );

  // nothing to take back yet: the room goes to the sections
  if (!canUndo && !canRedo) return null;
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
