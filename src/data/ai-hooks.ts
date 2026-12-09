"use client";
/** Accepting an assistant proposal: one optimistic, undoable trip write (plans, then items). */
import { applyOps, type ProposalOps } from "@/domain/ai/proposal";
import { useTripMutation } from "./hooks";
import { repository } from "./index";

/** `label` names the change in the undo history: the assistant's, or an import. */
export function useApplyProposal(tripId: string, label: "ai" | "import" = "ai") {
  return useTripMutation<ProposalOps>(
    tripId,
    async (ops) => {
      // repository() before the first await: offline, every call below is recorded for the outbox
      const repo = repository();
      for (const p of ops.plans) await repo.addPlan(p);
      for (const i of ops.add) await repo.addItem(i);
      if (ops.update.length) await repo.updateItems(tripId, ops.update);
      for (const id of ops.remove) await repo.deleteItem(tripId, id);
    },
    applyOps,
    (ops) => ({ key: label, values: { count: ops.add.length + ops.update.length + ops.remove.length }, toast: true }),
  );
}
