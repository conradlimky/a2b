/** Scroll the plan pane to a stop. */
export const reveal = (id: string) => document.querySelector(`[data-item="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
