"use client";
/** The Budget tab: where the money goes, who paid, and who owes whom. */
import { Download, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Segmented } from "@/components/form";
import { Button } from "@/components/ui/button";
import { summarise } from "@/domain/budget";
import { expensesCsv } from "@/domain/budget-csv";
import type { TripBundle } from "@/domain/types";
import { Section } from "@/features/overview/Section";
import { canEdit, useRole } from "@/features/planner/role";
import { BudgetMeter, CategoryBars, DayBars } from "./Charts";
import { useExpenseSheet } from "./expense-sheet";
import { Expenses } from "./Expenses";
import { HomeRate } from "./HomeRate";
import { moneyFor, useShowHome } from "./money";
import { SettleUp } from "./SettleUp";
import { usePerDay } from "./use-per-day";

export function Budget({ bundle }: { bundle: TripBundle }) {
  const t = useTranslations("budget");
  const editable = canEdit(useRole(bundle));
  const s = useMemo(() => summarise(bundle), [bundle]);
  const perDay = usePerDay(bundle);
  const wantHome = useShowHome((x) => x.home);
  const setHome = useShowHome((x) => x.set);
  const trip = bundle.trip;
  const money = moneyFor(trip, wantHome);
  const open = useExpenseSheet((x) => x.show);

  function download() {
    const blob = new Blob([expensesCsv(bundle)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${trip.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").toLowerCase() || "trip"}-expenses.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return (
    <div className="grid gap-5 px-[max(3vw,14px)] pt-5 pb-16">
      <div className="flex flex-wrap items-center gap-2">
        {editable && (
          <Button className="h-11" onClick={() => open({ prefill: {} })}>
            <Plus /> {t("add")}
          </Button>
        )}
        <Button variant="outline" className="h-11" onClick={download} disabled={!bundle.expenses.length}>
          <Download /> {t("csv")}
        </Button>
        {trip.homeCurrency && trip.homeCurrency !== trip.currency && trip.homeRate && (
          <div className="ml-auto">
            <Segmented label={t("showIn")} value={money.home ? "home" : "trip"} onChange={(v) => setHome(v === "home")}
              options={[{ value: "trip", label: trip.currency }, { value: "home", label: trip.homeCurrency }]} />
          </div>
        )}
      </div>
      <Section title={t("title")}>
        <BudgetMeter s={s} show={money.show} node={money.node} perDay={perDay} />
        <HomeRate trip={trip} editable={editable} />
      </Section>
      <Section title={t("byCategory")}>
        <CategoryBars s={s} show={money.show} node={money.node} />
      </Section>
      <Section title={t("byDay")}>
        <DayBars s={s} days={bundle.days} show={money.show} />
      </Section>
      {(bundle.members.length > 1 || bundle.settlements.length > 0) && (
        <Section title={t("settle")}>
          <SettleUp bundle={bundle} show={money.show} node={money.node} editable={editable} />
        </Section>
      )}
      <Section title={t("expenses")}>
        <Expenses bundle={bundle} node={money.node} editable={editable} />
      </Section>
    </div>
  );
}
