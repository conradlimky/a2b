"use client";
/** Start time and visit length for a day stop; an empty length means the kind's typical length. */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Field, inputClass } from "@/components/form";
import type { ItemPatch } from "@/domain/item-ops";
import type { Item } from "@/domain/types";
import { DEFAULT_MINUTES } from "@/lib/kinds";

export function TimeFields({ item, save }: { item: Item; save: (p: ItemPatch) => void }) {
  const t = useTranslations("places");
  // only what's typed here; untouched, the fields follow the stop (a tripmate may be changing it)
  const [start, setStart] = useState<string | null>(null);
  const [mins, setMins] = useState<string | null>(null);
  const commitStart = () => {
    if (start === null) return;
    setStart(null);
    const v = start || null;
    if (v !== item.startTime) save({ startTime: v });
  };
  const commitMins = () => {
    if (mins === null) return;
    setMins(null);
    const n = mins.trim() === "" ? null : Math.round(Number(mins));
    if (n != null && (!Number.isFinite(n) || n < 0 || n > 24 * 60)) return;
    if (n !== item.durationMinutes) save({ durationMinutes: n });
  };
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label={t("start")}>
        {(id) => (
          <input
            id={id}
            type="time"
            step={300}
            value={start ?? item.startTime ?? ""}
            onChange={(e) => setStart(e.target.value)}
            onBlur={commitStart}
            className={inputClass}
          />
        )}
      </Field>
      <Field label={t("length")} hint={item.durationMinutes == null ? t("lengthHint", { minutes: DEFAULT_MINUTES[item.kind] }) : undefined}>
        {(id, hintId) => (
          <input
            id={id}
            aria-describedby={hintId}
            type="number"
            inputMode="numeric"
            min={0}
            max={1440}
            step={5}
            placeholder={String(DEFAULT_MINUTES[item.kind])}
            value={mins ?? item.durationMinutes ?? ""}
            onChange={(e) => setMins(e.target.value)}
            onBlur={commitMins}
            className={inputClass}
          />
        )}
      </Field>
    </div>
  );
}
