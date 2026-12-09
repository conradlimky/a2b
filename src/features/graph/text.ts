"use client";
/** Turns the graph model's readout and finding parts into words. */
import { useTranslations } from "next-intl";
import type { Part } from "@/domain/day-graph";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function useGraphText() {
  const t = useTranslations("graph");
  const list = new Intl.ListFormat("en", { type: "conjunction" });
  return ([k, v = {}]: Part): string => {
    const s = (x: string | number | undefined) => String(x ?? "");
    switch (k) {
      case "skyAnd":
        return `${t(`sky.${s(v.sky)}`)}, ${t(`fall.${s(v.kind)}.${s(v.level)}`, { mm: s(v.mm) })}`;
      case "snowMm":
      case "rainMm":
        return cap(t(`fall.${k === "snowMm" ? "snow" : "rain"}.${s(v.level)}`, { mm: s(v.mm) }));
      case "skyOnly":
        return t(`sky.${s(v.sky)}`);
      case "leaving":
        return t("read.leaving", { name: s(v.name), mode: t(`by.${s(v.mode)}`) });
      case "fRush":
        return t("read.fRush", { windows: list.format(s(v.windows).split("|")) });
      default:
        return t(`read.${k}`, v);
    }
  };
}
