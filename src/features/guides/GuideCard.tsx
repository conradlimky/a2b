"use client";
/** A guide on Explore: one card per city of ours (or per published guide), its length on a slider and its season on a toggle. */
import { CalendarDays, Flower2, Leaf, Snowflake, Sun } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { caseColour, caseGround, groundStyle } from "@/design/places";
import type { GuideSummary } from "@/domain/guides";
import { cn } from "@/lib/utils";
import { SEASONS, stepDays, type GuideGroup } from "./groups";

const ICON = { any: CalendarDays, spring: Flower2, summer: Sun, autumn: Leaf, winter: Snowflake };
/** the longest plan a city gets for now */
const LONGEST = 5;

export function GuideCard({ group }: { group: GuideGroup }) {
  const t = useTranslations("guides.explore");
  const { id, city, plans } = group;
  const [picked, setPicked] = useState<GuideSummary>(plans[Math.floor(plans.length / 2)]);
  const g = plans.find((p) => p.slug === picked.slug) ?? plans[0];
  const days = plans.filter((p) => p.season === g.season).map((p) => p.dayCount);
  const max = Math.max(LONGEST, ...days);
  const name = city ?? g.title;
  const pick = (season: GuideSummary["season"], near: number) => {
    const of = plans.filter((p) => p.season === season);
    setPicked(of.reduce((a, b) => (Math.abs(b.dayCount - near) < Math.abs(a.dayCount - near) ? b : a)));
  };
  return (
    <li className="ground relative grid content-end overflow-hidden rounded-[20px] border-[2.5px] border-edge py-4 pr-4 pl-9 shadow-[0_4px_0_var(--edge)] transition-transform hover:-translate-y-1"
      style={groundStyle(caseGround(id))} data-guide-card data-city-guide={city ? id : undefined}>
      <span aria-hidden className="absolute inset-y-0 left-0 w-5 border-r-[2.5px] border-edge" style={{ background: caseColour(id) }} />
      <h2 className="a2b-title text-[24px]">
        <Link href={`/guides/${g.slug}`} className="after:absolute after:inset-0 hover:underline">{g.title}</Link>
      </h2>
      <p className="mt-1 text-[14px] font-bold">{group.place}</p>
      {g.summary && <p className="mt-2 text-[14px]">{g.summary}</p>}
      <p className="num mt-2 text-[13px] font-semibold">{t("meta", { days: g.dayCount, stops: g.stopCount, author: g.authorName || t("someone") })}</p>
      <div className="relative z-10 mt-3 max-w-72">
        <input type="range" min={1} max={max} value={g.dayCount} disabled={days.length < 2}
          aria-label={t("length", { name })} aria-valuetext={t("cityDays", { days: g.dayCount })}
          onChange={(e) => pick(g.season, stepDays(days, g.dayCount, Number(e.target.value)))}
          className="block h-8 w-full cursor-pointer accent-action disabled:cursor-not-allowed" />
        {/* a number under each length there is, a dot under the ones to come */}
        {max === LONGEST && (
          <p aria-hidden className="num flex justify-between text-[13px] font-bold">
            {Array.from({ length: max }, (_, k) => k + 1).map((n) => (
              <span key={n} className="grid h-5 w-4 place-items-center">{days.includes(n) ? n : <i className="size-1 rounded-full bg-current opacity-50" />}</span>
            ))}
          </p>
        )}
      </div>
      {g.season && (
        <div role="radiogroup" aria-label={t("season", { name })} className="relative z-10 mt-2 inline-flex w-fit rounded-full border-[2.5px] border-edge bg-surface p-0.5 text-ink">
          {SEASONS.map((s) => {
            const Icon = ICON[s];
            const on = s === g.season;
            return (
              <button key={s} type="button" role="radio" aria-checked={on} aria-label={t(`seasons.${s}`)} title={t(`seasons.${s}`)}
                disabled={!plans.some((p) => p.season === s)} onClick={() => pick(s, g.dayCount)}
                className={cn("inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-full text-[14px] font-bold hover:bg-pop hover:text-pop-ink disabled:pointer-events-none disabled:opacity-35",
                  on && "bg-ink px-3 text-surface hover:bg-ink hover:text-surface")}>
                <Icon aria-hidden className="size-4" />
                {on && <span>{t(`seasons.${s}`)}</span>}
              </button>
            );
          })}
        </div>
      )}
    </li>
  );
}
