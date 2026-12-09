import type { ItemKind } from "@/domain/types";

/**
 * Category colours for item kinds. Distinct from day colours: shown as a small chip on the
 * item, never on pins (pins always use the day colour).
 */
export const KIND_COLOUR: Record<ItemKind, string> = {
  food: "#e8590c",
  cafe: "#a0522d",
  sight: "#5f3dc4",
  outdoor: "#2b8a3e",
  activity: "#1971c2",
  event: "#c2255c",
  shop: "#0c8599",
  night: "#3b2f8f",
  lodging: "#495057",
  transit: "#868e96",
  other: "#868e96",
};

/** Kinds that are places of interest (the others are logistics). */
export const POI_KINDS: ItemKind[] = ["food", "cafe", "sight", "outdoor", "activity", "event", "shop", "night"];

/** Default visit length by kind, minutes (used when an item has a start but no duration). */
export const DEFAULT_MINUTES: Record<ItemKind, number> = {
  food: 75,
  cafe: 45,
  sight: 90,
  outdoor: 150,
  activity: 120,
  event: 90,
  shop: 60,
  night: 90,
  lodging: 30,
  transit: 30,
  other: 60,
};
