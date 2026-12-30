"use client";
/** "Whole day in Kakao Map / Google Maps": the plan's stops as one route (or parts, for long days), in the country's app and Google. */
import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import type { PlanView } from "@/features/planner/derive";
import type { DirectionsId } from "@/providers/directions";
import { providers } from "@/providers/registry";
import { dayRouteLinks } from "./route-links";

export function DayRouteLinks({ plan, app }: { plan: PlanView; app: DirectionsId }) {
  const t = useTranslations("export.route");
  const sets = [...new Set<DirectionsId>([app, "google"])].map((k) => ({
    k,
    urls: dayRouteLinks(plan, providers().directions(k)),
  }));
  if (!sets.some((s) => s.urls.length)) return null;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-mute print:hidden" data-day-route>
      <span>{t("label")}</span>
      {sets.map(({ k, urls }) =>
        urls.map((u, i) => (
          <a key={u} href={u} target="_blank" rel="noopener noreferrer" data-route-link={k}
            className="inline-flex min-h-8 items-center gap-1 font-semibold text-action hover:underline">
            {urls.length > 1 ? t("part", { app: t(k), n: i + 1, of: urls.length }) : t(k)}
            <ExternalLink aria-hidden className="size-3" />
          </a>
        )),
      )}
    </p>
  );
}
