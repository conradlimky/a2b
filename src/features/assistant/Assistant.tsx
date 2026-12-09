"use client";
/**
 * Trip assistant (M9): a side panel where the travellers ask for changes. Replies come with a
 * proposal (diff) that changes nothing until someone accepts it; places are resolved through
 * the places provider. Editors only.
 */
import { useQueryClient } from "@tanstack/react-query";
import { Send, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useApplyProposal } from "@/data/ai-hooks";
import { keys } from "@/data/hooks";
import { tripContext } from "@/domain/ai/context";
import { proposalDiff, type DiffDay } from "@/domain/ai/diff";
import { buildProposal, proposalOps, type ProposalOps, type Skip } from "@/domain/ai/proposal";
import { placeFromDetails } from "@/domain/item-ops";
import type { TripBundle } from "@/domain/types";
import type { TripView } from "@/features/planner/derive";
import { canEdit, useRole } from "@/features/planner/role";
import { usePlannerUi } from "@/features/planner/ui-store";
import { fmtDay } from "@/lib/format";
import { bySortKey } from "@/lib/order";
import { providers } from "@/providers/registry";
import { askAssistant } from "./api";
import { ProposalView, type ProposalStatus } from "./ProposalView";
import { TokenMeter } from "./TokenMeter";

interface Entry {
  id: string;
  role: "user" | "assistant";
  text: string;
  proposal?: { ops: ProposalOps; diff: DiffDay[]; skipped: Skip[]; status: ProposalStatus };
}

const resolve = async (q: string, near: { lat: number; lng: number } | null) => {
  const d = await providers().places.resolveText(q, near);
  return d ? placeFromDetails(d) : null;
};

/** Do the plans and stops a proposal refers to still exist? (someone may have edited meanwhile) */
const stillFits = (b: TripBundle, ops: ProposalOps) =>
  [...ops.update.map((u) => u.id), ...ops.remove].every((id) => b.items.some((i) => i.id === id)) &&
  ops.add.every((i) => b.plans.some((p) => p.id === i.dayPlanId) || ops.plans.some((p) => p.id === i.dayPlanId));

export function Assistant({ view }: { view: TripView }) {
  const t = useTranslations("assistant");
  const b = view.bundle;
  const qc = useQueryClient();
  const apply = useApplyProposal(b.trip.id);
  const editable = canEdit(useRole(b));
  const focusDayId = usePlannerUi((s) => s.focusDayId);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [remaining, setRemaining] = useState<number | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  if (!editable) return null;

  const days = bySortKey(b.days);
  const day = days.find((d) => d.id === focusDayId) ?? days[0];
  const dayName = day ? (day.date ? fmtDay(day.date) : t("dayN", { n: days.indexOf(day) + 1 })) : "";
  const scroll = () => requestAnimationFrame(() => logRef.current?.scrollTo({ top: logRef.current.scrollHeight }));
  const patch = (id: string, status: ProposalStatus) =>
    setEntries((xs) => xs.map((x) => (x.id === id && x.proposal ? { ...x, proposal: { ...x.proposal, status } } : x)));

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const bundle = qc.getQueryData<TripBundle>(keys.trip(b.trip.id)) ?? b;
    const mine: Entry = { id: crypto.randomUUID(), role: "user", text: q };
    const history = [...entries, mine].slice(-10).map(({ role, text }) => ({ role, text }));
    setEntries((xs) => [...xs, mine]);
    setInput("");
    setBusy(true);
    scroll();
    try {
      const { ctx, refs } = tripContext(bundle);
      const res = await askAssistant(ctx, history);
      let reply: Entry;
      if (res.kind === "limited") reply = { id: crypto.randomUUID(), role: "assistant", text: t("limited", { s: res.retryAfter }) };
      else if (res.kind === "error") reply = { id: crypto.randomUUID(), role: "assistant", text: t("failed") };
      else {
        setRemaining(res.remaining);
        const proposal = await buildProposal(bundle, res.toolCalls, refs, resolve);
        const ops = proposalOps(bundle, proposal, () => crypto.randomUUID());
        const diff = proposalDiff(bundle, ops);
        reply = {
          id: crypto.randomUUID(),
          role: "assistant",
          text: res.text,
          proposal: diff.length || proposal.skipped.length ? { ops, diff, skipped: proposal.skipped, status: diff.length ? "open" : "rejected" } : undefined,
        };
      }
      setEntries((xs) => [...xs, reply]);
    } finally {
      setBusy(false);
      scroll();
    }
  };

  const accept = (e: Entry) => {
    const now = qc.getQueryData<TripBundle>(keys.trip(b.trip.id)) ?? b;
    if (!e.proposal || !stillFits(now, e.proposal.ops)) {
      toast.error(t("stale"));
      patch(e.id, "rejected");
      return;
    }
    patch(e.id, "accepted");
    apply.mutate(e.proposal.ops, { onError: (err) => { patch(e.id, "open"); toast.error(err.message); } });
  };

  return (
    <>
      <Button variant="ghost" className="min-h-11 shrink-0 px-2.5 font-semibold text-action" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Sparkles aria-hidden /> <span className="max-sm:sr-only">{t("open")}</span>
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md" data-assistant>
          <SheetHeader>
            <SheetTitle>{t("title")}</SheetTitle>
            <SheetDescription>{t("description")}</SheetDescription>
          </SheetHeader>
          <div ref={logRef} role="log" aria-live="polite" aria-label={t("log")} className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
            {entries.length === 0 && (
              <div className="grid gap-2 pt-1">
                <p className="text-mute">{t("tryOne")}</p>
                {[t("chips.fill", { day: dayName }), t("chips.planB", { day: dayName })].map((c) => (
                  <Button key={c} variant="outline" className="h-auto min-h-11 justify-start text-left whitespace-normal" onClick={() => send(c)}>{c}</Button>
                ))}
              </div>
            )}
            {entries.map((e) => (
              <div key={e.id} className={e.role === "user" ? "mt-3 ml-8 rounded-lg bg-sunk p-2.5" : "mt-3"} data-entry={e.role}>
                <p className="text-[14.5px] whitespace-pre-wrap">{e.text}</p>
                {e.proposal && (
                  <ProposalView diff={e.proposal.diff} skipped={e.proposal.skipped} status={e.proposal.status} busy={apply.isPending}
                    onAccept={() => accept(e)}
                    onReject={() => patch(e.id, "rejected")} />
                )}
              </div>
            ))}
            {busy && <p className="mt-3 text-mute" role="status">{t("thinking")}</p>}
          </div>
          <form className="grid gap-2 border-t border-line p-4" onSubmit={(ev) => { ev.preventDefault(); send(input); }}>
            <div className="flex items-end gap-2">
              <Textarea value={input} rows={2} aria-label={t("ask")} placeholder={t("placeholder")} className="min-h-11 flex-1"
                onChange={(ev) => setInput(ev.target.value)}
                onKeyDown={(ev) => { if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); send(input); } }} />
              <Button type="submit" size="icon" className="size-11" aria-label={t("send")} disabled={busy || !input.trim()}><Send aria-hidden /></Button>
            </div>
            <TokenMeter remaining={remaining} />
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
