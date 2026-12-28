"use client";
/** One assistant proposal as a diff of the plans it touches, with Accept / Reject. */
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { DiffDay, RowState } from "@/domain/ai/diff";
import type { Skip } from "@/domain/ai/proposal";
import { clockText } from "@/lib/display";
import { fmtDay } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ProposalStatus = "open" | "accepted" | "rejected";

const MARK: Record<RowState, string> = { add: "+", in: "+", remove: "−", out: "−", time: "~", same: "" };
const TONE: Record<RowState, string> = {
  add: "text-info font-semibold",
  in: "text-info font-semibold",
  remove: "text-warn line-through",
  out: "text-warn line-through",
  time: "text-violet font-semibold",
  same: "text-mute",
};

export function ProposalView({ diff, skipped, status, busy, onAccept, onReject }: {
  diff: DiffDay[];
  skipped: Skip[];
  status: ProposalStatus;
  busy: boolean;
  onAccept: () => void;
  onReject: () => void;
}) {
  const t = useTranslations("assistant");
  return (
    <div className="mt-2 rounded-lg border-2 border-line bg-surface p-3" data-proposal={status}>
      <p className="text-[12.5px] font-bold tracking-wide text-mute uppercase">{t("proposal")}</p>
      {diff.map((d) => (
        <div key={d.dayId} className="mt-2" data-diff-day={d.date ?? d.n}>
          <p className="font-semibold">{t("dayHeading", { n: d.n, date: d.date ? fmtDay(d.date) : "" })}</p>
          {d.plans.map((p) => (
            <div key={p.planId} className="mt-1">
              <p className="text-[13.5px] font-semibold" data-diff-plan={p.label}>
                {p.isNew ? t("newPlan", { label: p.label, title: p.title }) : t("plan", { label: p.label })}
              </p>
              <ul className="mt-0.5 grid gap-0.5 text-[14px]">
                {p.rows.map((r) => (
                  <li key={r.id} data-change={r.state} className={cn("flex gap-2", TONE[r.state])}>
                    <span aria-hidden className="w-3 shrink-0 text-center">{MARK[r.state]}</span>
                    <span className="num min-w-11 shrink-0">{clockText(r.time)}</span>
                    <span className="min-w-0 flex-1">
                      {r.name}
                      {r.state !== "same" && (
                        <span className="ml-1.5 text-[12px] font-medium no-underline">
                          {r.state === "time" ? t("state.time", { was: clockText(r.was) || "–" }) : t(`state.${r.state}`)}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}
      {skipped.length > 0 && (
        <ul className="mt-2 text-[13px] text-mute">
          {skipped.map((s, k) => <li key={k}>{t(`skip.${s.key}`, s.values ?? {})}</li>)}
        </ul>
      )}
      {status === "open" ? diff.length > 0 && (
        <div className="mt-3 flex gap-2">
          <Button onClick={onAccept} disabled={busy}><Check aria-hidden /> {t("accept")}</Button>
          <Button variant="outline" onClick={onReject} disabled={busy}><X aria-hidden /> {t("reject")}</Button>
        </div>
      ) : (
        <p className="mt-2 text-[13px] font-semibold text-mute" role="status">{t(status)}</p>
      )}
    </div>
  );
}
