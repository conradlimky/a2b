"use client";
/**
 * During the trip, a trip opens on the Today tab the first time it's opened in this tab (D85).
 * After that, loading the page again stays where you were.
 */
import { useEffect } from "react";
import { tripPhase } from "@/domain/today";
import type { TripView } from "@/features/planner/derive";
import { TABS } from "@/features/planner/tabs";
import { usePlannerUi } from "@/features/planner/ui-store";

const opened = new Set<string>();
const CASE = "case";
const key = (tripId: string) => `a2b.section.${tripId}`;

/** where this trip was when the page last went away */
function kept(tripId: string): string | null {
  try {
    return sessionStorage.getItem(key(tripId));
  } catch {
    return null;
  }
}

export function useOpenOnToday(view: TripView, shared: boolean) {
  const id = view.bundle.trip.id;
  const days = view.days;
  const tab = usePlannerUi((s) => s.tab);
  const caseOpen = usePlannerUi((s) => s.caseOpen);
  useEffect(() => {
    if (shared || opened.has(id)) return;
    opened.add(id);
    const ui = usePlannerUi.getState();
    const was = kept(id);
    const back = TABS.find((x) => x.id === was);
    if (was === CASE) ui.setCaseOpen(true);
    else if (back) ui.setTab(back.id);
    else if (tripPhase(days.map((d) => ({ date: d.date, tz: d.tz })), Date.now()).phase === "during") ui.setTab("today");
  }, [id, days, shared]);
  useEffect(() => {
    if (shared) return;
    try {
      sessionStorage.setItem(key(id), caseOpen ? CASE : tab);
    } catch {
      /* not kept */
    }
  }, [id, shared, tab, caseOpen]);
}
