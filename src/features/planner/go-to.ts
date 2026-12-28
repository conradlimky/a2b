"use client";
/** Opens a section at one stop, day, booking, thing or expense, wherever you are in the trip. */
import type { TripBundle } from "@/domain/types";
import { usePlannerUi, type PlannerTab } from "./ui-store";

/** Scrolls to it and gives it the focus once the section has drawn it. */
function reveal(selector: string, focus?: string) {
  const look = (tries: number) => {
    const el = document.querySelector<HTMLElement>(`#planner-panel ${selector}`);
    if (!el) return void (tries && requestAnimationFrame(() => look(tries - 1)));
    for (let d = el.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
    el.scrollIntoView({ block: focus ? "center" : "start" });
    el.animate([{ boxShadow: "0 0 0 3px var(--action)" }, { boxShadow: "0 0 0 3px var(--action)", offset: 0.6 }, { boxShadow: "0 0 0 3px transparent" }], 1800);
    const to = focus ? el.querySelector<HTMLElement>(focus) : null;
    if (to) return to.focus({ preventScroll: true });
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  };
  usePlannerUi.getState().setMobileView("plan");
  requestAnimationFrame(() => look(60));
}

export function goToStop(b: TripBundle, itemId: string) {
  const plan = b.plans.find((p) => p.id === b.items.find((i) => i.id === itemId)?.dayPlanId);
  if (!plan) return;
  const ui = usePlannerUi.getState();
  ui.setItineraryView("list");
  ui.showPlan(plan.dayId, plan.id);
  ui.setTab("itinerary");
  ui.select(itemId);
  ui.focusDay(plan.dayId);
  reveal(`[data-item="${itemId}"]`, "button[data-name]");
}

export function goToDay(dayId: string) {
  const ui = usePlannerUi.getState();
  ui.setItineraryView("list");
  ui.setTab("itinerary");
  ui.focusDay(dayId);
  reveal(`#day-${CSS.escape(dayId)}`);
}

/** a booking card, or a row with its id in `data-row` */
export function goToRow(tab: PlannerTab, id: string) {
  usePlannerUi.getState().setTab(tab);
  reveal(`:is([data-booking="${id}"], [data-row="${id}"])`, "button, input, a");
}
