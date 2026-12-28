"use client";
/** Every expense, newest day first: what, who paid, how it's split, in its own currency and the trip's. */
import { BedDouble, Bus, Pencil, ShoppingBag, Ticket, Utensils, Wallet, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { expenseMinor } from "@/domain/budget";
import type { ExpenseCategory, TripBundle } from "@/domain/types";
import { fmtDay, fmtLongDate } from "@/lib/format";
import { useExpenseSheet } from "./expense-sheet";
import { fmt } from "./money";

export const CAT_ICON: Record<ExpenseCategory, LucideIcon> = {
  lodging: BedDouble, food: Utensils, transport: Bus, activities: Ticket, shopping: ShoppingBag, other: Wallet,
};

export function Expenses({ bundle, node, editable }: { bundle: TripBundle; node: (minor: number) => React.ReactNode; editable: boolean }) {
  const t = useTranslations("budget");
  const open = useExpenseSheet((s) => s.show);
  const cur = bundle.trip.currency;
  const name = (id: string) => bundle.members.find((m) => m.id === id)?.displayName ?? "?";
  const byDate = new Map<string, typeof bundle.expenses>();
  [...bundle.expenses].sort((a, b) => b.date.localeCompare(a.date) || a.description.localeCompare(b.description))
    .forEach((e) => byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]));
  if (!bundle.expenses.length) return <p className="text-mute">{t("noExpenses")}</p>;
  return (
    <div className="grid gap-4">
      {[...byDate].map(([date, list]) => (
        <section key={date} aria-label={fmtLongDate(date)}>
          <h3 className="mb-1 text-[13px] font-semibold text-mute uppercase">{fmtDay(date)}</h3>
          <ul className="grid divide-y divide-line">
            {list.map((e) => {
              const Icon = CAT_ICON[e.category];
              const shared = e.shares.filter((s) => s.value > 0).length;
              return (
                <li key={e.id} className="flex min-h-14 items-center gap-3 py-2" data-expense={e.description} data-row={e.id}>
                  <Icon className="size-5 shrink-0 text-mute" aria-label={t(`cat.${e.category}`)} />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 font-semibold [overflow-wrap:anywhere]">{e.description}</p>
                    {bundle.members.length > 1 && (
                      <p className="text-[13px] text-mute">
                        {t("paidBySplit", { name: name(e.paidBy), split: t(`split.${e.splitType}`), n: shared })}
                      </p>
                    )}
                  </div>
                  <p className="text-right tabular-nums">
                    {node(expenseMinor(e, cur))}
                    {e.currency !== cur && <span className="block text-[12px] text-mute">{fmt(e.amount, e.currency)} @ {e.fxRate}</span>}
                  </p>
                  {editable && (
                    <Button variant="ghost" size="icon-lg" aria-label={t("edit", { name: e.description })} onClick={() => open({ expense: e })}>
                      <Pencil />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
