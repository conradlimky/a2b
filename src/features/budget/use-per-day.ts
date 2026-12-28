"use client";
import { useMemo } from "react";
import { summarise } from "@/domain/budget";
import { daysLeft } from "@/domain/today";
import type { TripBundle } from "@/domain/types";
import { useNow } from "@/features/today/use-now";

/** What's left of the budget after everything planned, for each day still to come (minor units). */
export function usePerDay(b: TripBundle): { amount: number; days: number } | null {
  const s = useMemo(() => summarise(b), [b]);
  const days = daysLeft(b.days.map((d) => ({ date: d.date, tz: d.timezone ?? b.trip.timezone })), useNow());
  const left = s.budget == null ? 0 : s.budget - s.spent - s.planned;
  return left > 0 && days > 0 ? { amount: Math.floor(left / days), days } : null;
}
