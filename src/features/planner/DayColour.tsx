"use client";
/** Day colour: the header dot opens 12 swatches, a hex field and "Reset" (editors only). */
import { Check, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useUpdateDay } from "@/data/planner-hooks";
import type { Day } from "@/domain/types";
import { PALETTE, paletteColour, textOn } from "@/lib/colour";

const HEX6 = /^#?[0-9a-f]{6}$/i;
const norm = (s: string) => (s.startsWith("#") ? s : `#${s}`).toUpperCase();

export function DayColour({ tripId, day, n, colour, editable }: { tripId: string; day: Day; n: number; colour: string; editable: boolean }) {
  const t = useTranslations("dayColour");
  const update = useUpdateDay(tripId);
  const [hex, setHex] = useState<string | null>(null); // only while it's being typed
  const dot = <i aria-hidden className="block size-3.5 shrink-0 rounded-full ring-2 ring-white" style={{ background: colour }} />;
  if (!editable) return dot;
  const set = (c: string | null) => update.mutate({ id: day.id, patch: { colour: c } }, { onError: (e) => toast.error(e.message) });
  const commit = () => {
    setHex(null);
    if (hex === null || !HEX6.test(hex.trim())) return;
    const c = norm(hex.trim());
    if (c !== colour.toUpperCase()) set(c);
  };
  return (
    <Popover onOpenChange={() => setHex(null)}>
      <PopoverTrigger
        aria-label={t("change", { n })}
        className="grid size-7 shrink-0 place-items-center rounded-full outline-none hover:bg-sunk focus-visible:ring-2 focus-visible:ring-action"
      >
        {dot}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64">
        <p className="text-[14px] font-semibold">{t("title", { n })}</p>
        <div role="group" aria-label={t("swatches")} className="mt-2 grid grid-cols-6 gap-1.5">
          {PALETTE.map((c) => {
            const on = c.toUpperCase() === colour.toUpperCase();
            return (
              <button
                key={c}
                type="button"
                aria-label={c}
                aria-pressed={on}
                onClick={() => set(c === paletteColour(day.dayIndex) ? null : c)}
                className="grid size-8 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
                style={{ background: c, color: textOn(c) }}
              >
                {on && <Check className="size-4" />}
              </button>
            );
          })}
        </div>
        <label className="mt-3 flex items-center gap-2 text-[13px]">
          <span className="text-mute">{t("hex")}</span>
          <input
            value={hex ?? colour}
            onChange={(e) => setHex(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && commit()}
            spellCheck={false}
            maxLength={7}
            className="num h-9 w-28 rounded-md border-2 border-line bg-surface px-2 uppercase outline-none focus-visible:border-action"
          />
          <i aria-hidden className="size-6 rounded-full border-2 border-line" style={{ background: hex !== null && HEX6.test(hex.trim()) ? norm(hex.trim()) : colour }} />
        </label>
        <button
          type="button"
          disabled={!day.colour}
          onClick={() => set(null)}
          className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold text-action disabled:text-mute disabled:opacity-60"
        >
          <RotateCcw className="size-3.5" /> {t("reset")}
        </button>
      </PopoverContent>
    </Popover>
  );
}
