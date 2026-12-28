"use client";
/** − 3 + : how many of a thing. */
import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

export function Stepper({ name, qty, onChange }: { name: string; qty: number; onChange: (by: number) => void }) {
  const t = useTranslations("goods");
  const knob = "grid size-10 place-items-center rounded-full hover:bg-pop hover:text-pop-ink disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-inherit";
  return (
    <span className="inline-flex shrink-0 items-center">
      <button type="button" className={`${knob} max-sm:disabled:hidden`} aria-label={t("less", { name })} disabled={qty <= 1} onClick={() => onChange(-1)}>
        <Minus aria-hidden className="size-4" />
      </button>
      <span className="num min-w-5 text-center font-extrabold" data-qty>
        {qty}
      </span>
      <button type="button" className={knob} aria-label={t("more", { name })} disabled={qty >= 99} onClick={() => onChange(1)}>
        <Plus aria-hidden className="size-4" />
      </button>
    </span>
  );
}
