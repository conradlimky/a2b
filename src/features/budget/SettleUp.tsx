"use client";
/** Balances, the fewest repayments that settle everyone, and repayments already made. */
import { ArrowRight, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAddSettlement, useDeleteSettlement } from "@/data/budget-hooks";
import { balances, fromMinor, settleUp, toMinor } from "@/domain/budget";
import type { TripBundle } from "@/domain/types";
import { cn } from "@/lib/utils";

export function SettleUp({ bundle, show, node, editable }: { bundle: TripBundle; show: (minor: number) => string; node: (minor: number) => React.ReactNode; editable: boolean }) {
  const t = useTranslations("budget");
  const tc = useTranslations("common");
  const add = useAddSettlement(bundle.trip.id);
  const del = useDeleteSettlement(bundle.trip.id);
  const cur = bundle.trip.currency;
  const bal = balances(bundle);
  const moves = settleUp(bal);
  const name = (id: string) => bundle.members.find((m) => m.id === id)?.displayName ?? "?";
  const onError = (e: Error) => toast.error(tc("error", { message: e.message }));
  return (
    <div className="grid gap-4">
      <ul className="grid gap-1" aria-label={t("balances")}>
        {[...bal].map(([id, v]) => (
          <li key={id} className="flex min-h-9 items-center justify-between gap-3" data-balance={name(id)}>
            <span className="font-semibold">{name(id)}</span>
            <span className={cn("tabular-nums", v < 0 ? "text-warn" : v > 0 ? "text-ink" : "text-mute")}>
              {v > 0 ? t("getsBack", { amount: show(v) }) : v < 0 ? t("owes", { amount: show(-v) }) : t("even")}
            </span>
          </li>
        ))}
      </ul>
      <div>
        <h3 className="mb-1.5 font-semibold">{t("toSettle")}</h3>
        {moves.length === 0 ? (
          <p className="text-mute">{t("allSettled")}</p>
        ) : (
          <ul className="grid gap-1.5">
            {moves.map((m) => (
              <li key={`${m.from}-${m.to}`} className="flex flex-wrap items-center gap-2 rounded-lg bg-sunk px-3 py-2" data-transfer>
                <span className="font-semibold">{name(m.from)}</span>
                <ArrowRight className="size-4 text-mute" aria-label={t("pays")} />
                <span className="font-semibold">{name(m.to)}</span>
                <span className="tabular-nums">{node(m.amount)}</span>
                {editable && (
                  <Button variant="outline" size="sm" className="ml-auto min-h-9" disabled={add.isPending}
                    onClick={() => add.mutate({ id: crypto.randomUUID(), tripId: bundle.trip.id, fromMember: m.from, toMember: m.to,
                      amount: fromMinor(m.amount, cur), currency: cur, settledAt: new Date().toISOString() }, { onError })}>
                    {t("markSettled")}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {bundle.settlements.length > 0 && (
        <div>
          <h3 className="mb-1.5 font-semibold">{t("repaid")}</h3>
          <ul className="grid gap-1">
            {bundle.settlements.map((s) => (
              <li key={s.id} className="flex min-h-9 items-center gap-2 text-[14px]" data-settlement>
                <span className="flex-1">{t("repaidLine", { from: name(s.fromMember), to: name(s.toMember), amount: show(toMinor(s.amount, cur)) })}</span>
                {editable && (
                  <Button variant="ghost" size="icon-lg" aria-label={t("undoRepaid", { from: name(s.fromMember), to: name(s.toMember) })}
                    onClick={() => del.mutate(s.id, { onError })}>
                    <Undo2 />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
