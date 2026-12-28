"use client";
/** What a day has cost so far, in Today: its expenses, their total, and a quick way to add one. */
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { expenseMinor, fromMinor } from "@/domain/budget";
import type { TripBundle } from "@/domain/types";
import { useExpenseSheet } from "@/features/budget/expense-sheet";
import { Money } from "@/features/budget/MoneyText";
import { usePerDay } from "@/features/budget/use-per-day";

export function Spent({ bundle, date, live, editable }: { bundle: TripBundle; date: string; live: boolean; editable: boolean }) {
  const t = useTranslations("today");
  const show = useExpenseSheet((s) => s.show);
  const cur = bundle.trip.currency;
  const perDay = usePerDay(bundle);
  const spent = bundle.expenses.filter((e) => e.date === date);
  if (!spent.length && !(live && editable)) return null;
  const total = spent.reduce((n, e) => n + expenseMinor(e, cur), 0);
  return (
    <section aria-labelledby="today-spent" className="grid gap-1 rounded-2xl border-2 border-line p-3" data-today-spent>
      <div className="flex flex-wrap items-center gap-x-3">
        <h3 id="today-spent" className="font-semibold">{t("spent")}</h3>
        <span data-spent-total><Money amount={fromMinor(total, cur)} currency={cur} className="font-semibold" /></span>
        {editable && (
          <button type="button" onClick={() => show({ prefill: { date } })} className="ml-auto inline-flex min-h-11 items-center gap-1 font-semibold text-action hover:underline">
            <Plus aria-hidden className="size-4" /> {t("addCost")}
          </button>
        )}
      </div>
      {live && perDay && (
        <p className="text-[14px]" data-per-day>
          {t.rich("perDay", { amount: () => <Money amount={fromMinor(perDay.amount, cur)} currency={cur} className="font-semibold" /> })}
        </p>
      )}
      {spent.length > 0 && (
        <ul>
          {spent.map((e) => (
            <li key={e.id} className="flex min-h-11 items-center gap-3 text-[14px]">
              {editable ? (
                <button type="button" onClick={() => show({ expense: e })} className="min-h-11 min-w-0 flex-1 truncate text-left hover:underline">{e.description}</button>
              ) : (
                <span className="min-w-0 flex-1 truncate">{e.description}</span>
              )}
              <Money amount={e.amount} currency={e.currency} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
