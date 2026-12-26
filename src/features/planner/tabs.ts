/** The planner's sections, in order, each with the thing in the suitcase that stands for it. */
import { BookUser, Camera, ClipboardList, Map as MapIcon, Package, ShoppingBag, Smartphone, Tag, Umbrella, Wallet, type LucideIcon } from "lucide-react";
import type { PlannerTab } from "./ui-store";

export const TABS: { id: PlannerTab; icon: LucideIcon }[] = [
  { id: "overview", icon: Tag },
  { id: "itinerary", icon: MapIcon },
  { id: "today", icon: Smartphone },
  { id: "log", icon: BookUser },
  { id: "budget", icon: Wallet },
  { id: "checklists", icon: ClipboardList },
  { id: "packing", icon: Package },
  { id: "shopping", icon: ShoppingBag },
  { id: "journal", icon: Camera },
  { id: "conditions", icon: Umbrella },
];
/** what a share link shows */
export const SHARED_TABS: PlannerTab[] = ["itinerary", "log"];
