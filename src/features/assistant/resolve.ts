/** Shared by the assistant and import: resolve a place name, and check a proposal against the latest trip. */
import type { ProposalOps } from "@/domain/ai/proposal";
import { placeFromDetails } from "@/domain/item-ops";
import type { TripBundle } from "@/domain/types";
import { providers } from "@/providers/registry";

export const resolvePlace = async (q: string, near: { lat: number; lng: number } | null) => {
  const d = await providers().places.resolveText(q, near);
  return d ? placeFromDetails(d) : null;
};

/** Do the plans and stops a proposal refers to still exist? (someone may have edited meanwhile) */
export const stillFits = (b: TripBundle, ops: ProposalOps) =>
  [...ops.update.map((u) => u.id), ...ops.remove].every((id) => b.items.some((i) => i.id === id)) &&
  ops.add.every((i) => b.plans.some((p) => p.id === i.dayPlanId) || ops.plans.some((p) => p.id === i.dayPlanId));
