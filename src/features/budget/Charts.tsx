"use client";
/**
 * Budget charts: a meter against the budget, ranked bars by category and bars by day. Two
 * series everywhere (spent, planned), figures printed beside the marks, hover/focus tooltips,
 * and a table for the day bars.
 */
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { BudgetSummary } from "@/domain/budget";
import type { Day } from "@/domain/types";
import { cn } from "@/lib/utils";

type Show = (minor: number) => string;
type Node = (minor: number) => React.ReactNode;
const SPENT = "var(--chart-spent)";
const PLANNED = "var(--chart-planned)";

export function Legend() {
  const t = useTranslations("budget");
  return (
    <p className="flex gap-4 text-[13px] text-mute">
      {[[SPENT, t("spent")], [PLANNED, t("planned")]].map(([c, label]) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <i className="inline-block size-2.5 rounded-[3px]" style={{ background: c }} aria-hidden />
          {label}
        </span>
      ))}
    </p>
  );
}

/** Two segments end to end with a 2px gap, rounded at the free ends. */
function Stack({ spent, planned, of, className }: { spent: number; planned: number; of: number; className?: string }) {
  const pct = (v: number) => `${of > 0 ? (v / of) * 100 : 0}%`;
  return (
    <div className={cn("flex h-full gap-[2px]", className)}>
      {spent > 0 && <i className="block h-full rounded-[4px]" style={{ width: pct(spent), background: SPENT }} />}
      {planned > 0 && <i className="block h-full rounded-[4px]" style={{ width: pct(planned), background: PLANNED }} />}
    </div>
  );
}

function Tip({ children, content }: { children: ReactNode; content: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent className="text-[13px]">{content}</TooltipContent>
    </Tooltip>
  );
}

export function BudgetMeter({ s, show, node, perDay }: { s: BudgetSummary; show: Show; node: Node; perDay: { amount: number; days: number } | null }) {
  const t = useTranslations("budget");
  const used = s.spent + s.planned;
  const of = Math.max(s.budget ?? 0, used);
  const left = s.budget != null ? s.budget - used : null;
  return (
    <div className="grid gap-2">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="a2b-title text-[28px] tabular-nums" data-spent>{node(s.spent)}</span>
        <span className="text-mute">{t("spentOf", { planned: show(s.planned) })}</span>
        {s.budget != null && <span className="text-mute">{t("budgetOf", { budget: show(s.budget) })}</span>}
      </p>
      <Tip content={<>{t("spent")}: {show(s.spent)} · {t("planned")}: {show(s.planned)}{s.budget != null && <> · {t("budget")}: {show(s.budget)}</>}</>}>
        <div tabIndex={0} role="img" aria-label={t("meterLabel", { spent: show(s.spent), planned: show(s.planned), budget: s.budget != null ? show(s.budget) : "–" })}
          className="relative h-4 rounded-[4px] bg-sunk">
          <Stack spent={s.spent} planned={s.planned} of={of} />
          {s.budget != null && used > s.budget && (
            <i className="absolute top-[-3px] bottom-[-3px] w-[2px] bg-ink" style={{ left: `${(s.budget / of) * 100}%` }} aria-hidden />
          )}
        </div>
      </Tip>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Legend />
        {left != null && (
          <p className={cn("text-[14px] font-semibold", left < 0 ? "text-warn" : "text-ink")} data-left>
            {left < 0 ? `⚠ ${t("over", { amount: show(-left) })}` : t("left", { amount: show(left) })}
          </p>
        )}
      </div>
      {perDay && <p className="text-[15px]" data-per-day>{t.rich("perDay", { amount: () => <b className="font-extrabold tabular-nums">{node(perDay.amount)}</b>, days: perDay.days })}</p>}
    </div>
  );
}

export function CategoryBars({ s, show, node }: { s: BudgetSummary; show: Show; node: Node }) {
  const t = useTranslations("budget");
  const rows = Object.entries(s.byCategory)
    .map(([cat, v]) => ({ cat, ...v, total: v.spent + v.planned }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total);
  const max = rows[0]?.total ?? 0;
  if (!rows.length) return <p className="text-mute">{t("nothingYet")}</p>;
  return (
    <ul className="grid gap-2.5" aria-label={t("byCategory")}>
      {rows.map((r) => (
        <li key={r.cat} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3 max-sm:grid-cols-[1fr_auto]" data-category={r.cat}>
          <span className="font-semibold">{t(`cat.${r.cat}`)}</span>
          <Tip content={<>{t("spent")}: {show(r.spent)} · {t("planned")}: {show(r.planned)}</>}>
            <div tabIndex={0} role="img" aria-label={`${t(`cat.${r.cat}`)}: ${t("spent")} ${show(r.spent)}, ${t("planned")} ${show(r.planned)}`}
              className="h-3 py-0 max-sm:order-3 max-sm:col-span-2">
              <Stack spent={r.spent} planned={r.planned} of={max} />
            </div>
          </Tip>
          <span className="text-right tabular-nums">
            {node(r.total)}
            {r.planned > 0 && <span className="block text-[12px] text-mute">{t("ofWhichPlanned", { amount: show(r.planned) })}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function DayBars({ s, days, show }: { s: BudgetSummary; days: Day[]; show: Show }) {
  const t = useTranslations("budget");
  const cols = s.byDay.filter((d) => d.dayId !== null || d.spent + d.planned > 0);
  const max = Math.max(1, ...cols.map((c) => c.spent + c.planned));
  const label = (id: string | null) => {
    const d = days.find((x) => x.id === id);
    return d ? d.dayIndex + 1 : t("otherDates");
  };
  const long = (id: string | null) => {
    const d = days.find((x) => x.id === id);
    return d ? `${t("dayN", { n: d.dayIndex + 1 })}${d.date ? ` · ${d.date}` : ""}${d.title ? ` · ${d.title}` : ""}` : t("otherDatesLong");
  };
  return (
    <div className="grid gap-2">
      {/* bars and their labels scroll together */}
      <div className="overflow-x-auto" aria-hidden>
      <div className="flex h-40 w-full min-w-fit items-end gap-[2px] border-b border-line">
        {cols.map((c) => {
          const total = c.spent + c.planned;
          return (
            <Tip key={c.dayId ?? "other"} content={<>{long(c.dayId)}<br />{t("spent")}: {show(c.spent)} · {t("planned")}: {show(c.planned)}</>}>
              <div tabIndex={-1} className={cn("flex h-full w-0 flex-1 flex-col justify-end", c.dayId ? "min-w-4" : "min-w-9")} data-day-bar={c.dayId ?? "other"}>
                <div className="flex flex-col-reverse gap-[2px]" style={{ height: `${(total / max) * 100}%` }}>
                  {c.spent > 0 && <i className="block rounded-b-none rounded-t-[4px]" style={{ height: `${(c.spent / total) * 100}%`, background: SPENT, minHeight: 2 }} />}
                  {c.planned > 0 && <i className="block rounded-t-[4px]" style={{ height: `${(c.planned / total) * 100}%`, background: PLANNED, minHeight: 2 }} />}
                </div>
              </div>
            </Tip>
          );
        })}
      </div>
      <div className="flex w-full min-w-fit gap-[2px] pt-2 text-center text-[11.5px] text-mute">
        {cols.map((c) => <span key={c.dayId ?? "o"} className={cn("w-0 flex-1", c.dayId ? "min-w-4" : "min-w-9")}>{label(c.dayId)}</span>)}
      </div>
      </div>
      <details className="text-[13.5px]">
        <summary className="min-h-9 cursor-pointer font-semibold text-mute">{t("asTable")}</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">{t("byDay")}</caption>
          <thead><tr className="text-mute"><th className="font-semibold">{t("day")}</th><th className="text-right font-semibold">{t("spent")}</th><th className="text-right font-semibold">{t("planned")}</th></tr></thead>
          <tbody>
            {cols.map((c) => (
              <tr key={c.dayId ?? "o"} className="border-t border-line"><td className="py-1">{long(c.dayId)}</td><td className="text-right">{show(c.spent)}</td><td className="text-right">{show(c.planned)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
