"use client";
/** During the trip, a trip opens on the Today tab the first time it's opened in this tab (D85). */
import { useEffect } from "react";
import { tripPhase } from "@/domain/today";
import type { TripView } from "@/features/planner/derive";
import { usePlannerUi } from "@/features/planner/ui-store";

const opened = new Set<string>();

export function useOpenOnToday(view: TripView, shared: boolean) {
  const id = view.bundle.trip.id;
  const days = view.days;
  useEffect(() => {
    if (shared || opened.has(id)) return;
    opened.add(id);
    const phase = tripPhase(days.map((d) => ({ date: d.date, tz: d.tz })), Date.now());
    if (phase.phase === "during") usePlannerUi.getState().setTab("today");
  }, [id, days, shared]);
}
