"use client";
import { create } from "zustand";
import type { Target } from "@/domain/item-ops";

export type PlannerTab =
  | "overview"
  | "itinerary"
  | "today"
  | "log"
  | "budget"
  | "packing"
  | "shopping"
  | "journal"
  | "conditions";

interface PlannerUi {
  tab: PlannerTab;
  /** the trip shows as its open suitcase (from the belt, or the case button) instead of the plan */
  caseOpen: boolean;
  setCaseOpen(open: boolean): void;
  /** phone layout shows one pane at a time */
  mobileView: "plan" | "map";
  /** the right pane as the 3D mini city or the street map */
  mapView: "city" | "streets";
  setMapView(v: "city" | "streets"): void;
  /** plan pane width, % of the window (desktop) */
  paneWidth: number;
  hoveredId: string | null;
  selectedId: string | null;
  /** plan ids hidden on the map, toggled from the day card */
  hiddenPlans: Record<string, boolean>;
  /** day to fit the map to */
  focusDayId: string | null;
  setTab(tab: PlannerTab): void;
  /** the Itinerary tab as day cards or as a calendar */
  itineraryView: "list" | "calendar";
  setItineraryView(v: "list" | "calendar"): void;
  /** calendar zoom, px per minute */
  calendarScale: number;
  setCalendarScale(v: number): void;
  setMobileView(v: "plan" | "map"): void;
  setPaneWidth(w: number): void;
  hover(id: string | null): void;
  select(id: string | null): void;
  togglePlan(planId: string, hidden: boolean): void;
  focusDay(dayId: string | null): void;
  /** item shown in the details drawer */
  detailsId: string | null;
  openDetails(id: string | null): void;
  /** waiting for a click on the map to drop a pin into this day plan or list */
  pinDrop: { target: Target; label: string } | null;
  setPinDrop(p: { target: Target; label: string } | null): void;
  /** multi-selection for moving several items at once */
  multi: string[];
  toggleMulti(id: string): void;
  setMulti(ids: string[]): void;
  /** plan shown in each day card (day id → plan id); default is Plan A */
  activePlan: Record<string, string>;
  showPlan(dayId: string, planId: string): void;
  /** legend toggles (personal view, not saved to the trip) */
  hiddenDays: Record<string, boolean>;
  toggleDay(dayId: string, hidden: boolean): void;
  /** Focus: only this day on the map, and the map goes there; null brings every day back */
  showOnly(dayId: string | null, allDayIds: string[]): void;
  /** Focus is on: opening something on another day moves it there. Picking days by hand ends it. */
  oneDay: boolean;
  /** goes up to send the map to the focused day again, though the day hasn't changed */
  refit: number;
  hideBookings: boolean;
  toggleLayer(layer: "bookings"): void;
}

export const PANE_MIN = 28;
export const PANE_MAX = 72;
const PANE_KEY = "a2b.pane";

/** Stored pane width; read after mount so server and client render the same first frame. */
export const storedPaneWidth = (): number | null => {
  try {
    const v = Number(localStorage.getItem(PANE_KEY));
    return v >= PANE_MIN && v <= PANE_MAX ? v : null;
  } catch {
    return null;
  }
};

let opener: Element | null = null;

/** The element that opened the details drawer, once (focus goes back there on close). */
export function takeDetailsOpener(): HTMLElement | null {
  const el = opener;
  opener = null;
  return el instanceof HTMLElement && el.isConnected ? el : null;
}

export const usePlannerUi = create<PlannerUi>((set) => ({
  tab: "itinerary",
  caseOpen: false,
  setCaseOpen: (caseOpen) => set({ caseOpen }),
  mobileView: "plan",
  mapView: "city",
  setMapView: (mapView) => set({ mapView }),
  paneWidth: 45,
  hoveredId: null,
  selectedId: null,
  hiddenPlans: {},
  focusDayId: null,
  setTab: (tab) => set({ tab }),
  itineraryView: "list",
  setItineraryView: (itineraryView) => set({ itineraryView }),
  calendarScale: 0.8,
  setCalendarScale: (calendarScale) => set({ calendarScale }),
  setMobileView: (mobileView) => set({ mobileView }),
  setPaneWidth: (w) => {
    const paneWidth = Math.min(PANE_MAX, Math.max(PANE_MIN, w));
    try {
      localStorage.setItem(PANE_KEY, paneWidth.toFixed(1));
    } catch {
      /* not persisted */
    }
    set({ paneWidth });
  },
  hover: (hoveredId) => set({ hoveredId }),
  select: (selectedId) => set({ selectedId }),
  togglePlan: (planId, hidden) =>
    set((s) => ({ hiddenPlans: { ...s.hiddenPlans, [planId]: hidden } })),
  focusDay: (focusDayId) =>
    set((s) => ({
      focusDayId,
      ...(s.oneDay && focusDayId && s.hiddenDays[focusDayId] && { hiddenDays: Object.fromEntries(Object.keys(s.hiddenDays).map((id) => [id, id !== focusDayId])) }),
    })),
  detailsId: null,
  openDetails: (detailsId) => {
    // remember what opened the drawer so closing it can hand focus back
    if (detailsId && !usePlannerUi.getState().detailsId && typeof document !== "undefined") opener = document.activeElement;
    set(detailsId ? { detailsId, selectedId: detailsId } : { detailsId });
  },
  pinDrop: null,
  setPinDrop: (pinDrop) => set(pinDrop ? { pinDrop, mobileView: "map" } : { pinDrop }),
  multi: [],
  toggleMulti: (id) =>
    set((s) => ({ multi: s.multi.includes(id) ? s.multi.filter((x) => x !== id) : [...s.multi, id] })),
  setMulti: (multi) => set({ multi }),
  activePlan: {},
  showPlan: (dayId, planId) => set((s) => ({ activePlan: { ...s.activePlan, [dayId]: planId } })),
  hiddenDays: {},
  toggleDay: (dayId, hidden) => set((s) => ({ oneDay: false, hiddenDays: { ...s.hiddenDays, [dayId]: hidden } })),
  showOnly: (dayId, allDayIds) =>
    set((s) => ({
      oneDay: dayId !== null,
      hiddenDays: Object.fromEntries(allDayIds.map((id) => [id, dayId !== null && id !== dayId])),
      ...(dayId && { focusDayId: dayId, refit: s.refit + 1, mobileView: "map" }),
    })),
  oneDay: false,
  refit: 0,
  hideBookings: false,
  toggleLayer: (layer) =>
    set((s) => (layer === "bookings" ? { hideBookings: !s.hideBookings } : {})),
}));
