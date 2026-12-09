"use client";
/** Dev token meter: shown in development, and whenever the mock model answers. */
import { useTranslations } from "next-intl";
import { useAiMeter } from "./api";

const DEV = process.env.NODE_ENV !== "production";

export function TokenMeter({ remaining }: { remaining: number | null }) {
  const t = useTranslations("assistant.meter");
  const m = useAiMeter();
  if (!DEV && m.model !== "mock") return null;
  const n = (x: number) => x.toLocaleString();
  return (
    <p className="num border-t border-line pt-2 text-[12px] whitespace-normal text-mute" data-token-meter>
      {t("line", { calls: m.calls, input: n(m.input), output: n(m.output), model: m.model ?? "–", usd: m.usd.toFixed(4) })}
      {remaining != null && <> · {t("left", { n: remaining })}</>}
    </p>
  );
}
