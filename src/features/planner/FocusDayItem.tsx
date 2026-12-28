"use client";
/** Menu item: show only this day on the map, or bring the other days back when it already is the only one. */
import { Focus } from "lucide-react";
import { useTranslations } from "next-intl";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { usePlannerView } from "./dnd";
import { usePlannerUi } from "./ui-store";

export function FocusDayItem({ dayId }: { dayId: string }) {
  const t = useTranslations("planner");
  const { days } = usePlannerView().view;
  const hiddenDays = usePlannerUi((s) => s.hiddenDays);
  const day = days.find((d) => d.day.id === dayId);
  if (!day || days.length < 2) return null;
  const alone = days.every((d) => (hiddenDays[d.day.id] ?? d.day.hiddenOnMap) === (d !== day));
  return (
    <DropdownMenuItem onSelect={() => usePlannerUi.getState().showOnly(alone ? null : dayId, days.map((d) => d.day.id))}>
      <Focus /> {alone ? t("showAllDays") : t("focusDay", { n: day.n })}
    </DropdownMenuItem>
  );
}
