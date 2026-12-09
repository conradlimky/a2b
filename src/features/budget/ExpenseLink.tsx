"use client";
/** "Add as expense" on a stop or booking (prefilled), or its expense if there is one. */
import { Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { expenseMinor, fromMinor, itemCategory, reservationCategory } from "@/domain/budget";
import type { TripBundle } from "@/domain/types";
import { useExpenseSheet } from "./expense-sheet";
import { fmt } from "./money";

export function ExpenseLink({ bundle, itemId, reservationId }: { bundle: TripBundle; itemId?: string; reservationId?: string }) {
  const t = useTranslations("budget");
  const show = useExpenseSheet((s) => s.show);
  const cur = bundle.trip.currency;
  const linked = bundle.expenses.find((e) => (itemId && e.itemId === itemId) || (reservationId && e.reservationId === reservationId));
  if (linked)
    return (
      <Button variant="outline" className="h-11 w-fit" onClick={() => show({ expense: linked })}>
        <Wallet /> {t("linked", { amount: fmt(fromMinor(expenseMinor(linked, cur), cur), cur) })}
      </Button>
    );
  const item = itemId ? bundle.items.find((i) => i.id === itemId) : undefined;
  const res = reservationId ? bundle.reservations.find((r) => r.id === reservationId) : undefined;
  const dayOf = (planId: string | null) => {
    const plan = bundle.plans.find((p) => p.id === planId);
    return bundle.days.find((d) => d.id === plan?.dayId)?.date ?? undefined;
  };
  const prefill = item
    ? { description: item.name, amount: item.cost != null ? String(item.cost) : "", currency: item.costCurrency ?? cur, category: itemCategory(item), date: dayOf(item.dayPlanId), itemId: item.id }
    : res
      ? { description: res.title, amount: res.cost != null ? String(res.cost) : "", currency: res.currency ?? cur, category: reservationCategory(res), date: res.startAt?.slice(0, 10), reservationId: res.id }
      : {};
  const clean = Object.fromEntries(Object.entries(prefill).filter(([, v]) => v !== undefined));
  return (
    <Button variant="outline" className="h-11 w-fit" onClick={() => show({ prefill: clean })}>
      <Wallet /> {t("addFor")}
    </Button>
  );
}
