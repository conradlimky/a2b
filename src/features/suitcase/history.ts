/** Going from the case into a section adds a step to the browser's history, so Back returns to the case. */
import { usePlannerUi, type PlannerTab } from "@/features/planner/ui-store";

const KEY = "a2bSection";
const inSection = () => (history.state as Record<string, unknown> | null)?.[KEY] as PlannerTab | undefined;

export function enterFromCase(tab: PlannerTab) {
  usePlannerUi.setState({ tab, caseOpen: false, mobileView: "plan" });
  history.pushState({ [KEY]: tab }, "");
}

/** the case button in the planner */
export function backToCase() {
  if (inSection()) history.back();
  else usePlannerUi.setState({ caseOpen: true });
}

/** Back and Forward inside one trip; call from an effect. */
export function followHistory(tripId: string): () => void {
  let hash = location.hash;
  const on = () => {
    const jumped = location.hash !== hash;
    hash = location.hash;
    if (location.pathname !== `/trips/${tripId}`) return;
    const tab = inSection();
    // a link to a day on this page (#day-…) is a history step too, but not one out of the section
    if (!tab && jumped) return;
    usePlannerUi.setState(tab ? { tab, caseOpen: false } : { caseOpen: true });
  };
  addEventListener("popstate", on);
  return () => removeEventListener("popstate", on);
}
