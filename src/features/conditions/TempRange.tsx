/** One day's low-to-high bar on the trip's shared temperature scale, with 0 °C marked. */
import { useTranslations } from "next-intl";
import { fmtDeg } from "@/lib/format";

export function TempRange({ lo, hi, scale }: { lo: number; hi: number; scale: { min: number; max: number } }) {
  const t = useTranslations("conditions");
  const x = (v: number) => ((v - scale.min) / (scale.max - scale.min)) * 100;
  const zero = scale.min < 0 && scale.max > 0 ? x(0) : null;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2" role="img" aria-label={t("range", { lo: fmtDeg(lo), hi: fmtDeg(hi) })} data-temp={`${Math.round(lo)},${Math.round(hi)}`}>
      <span className="w-9 shrink-0 text-right text-[13px] tabular-nums text-mute" aria-hidden>{fmtDeg(lo)}</span>
      <div className="relative h-2 min-w-16 flex-1 rounded-full bg-field">
        {zero != null && <i className="absolute inset-y-[-3px] w-px bg-ink/30" style={{ left: `${zero}%` }} aria-hidden />}
        <i
          className="absolute inset-y-0 rounded-[4px]"
          style={{ left: `${x(lo)}%`, width: `${Math.max(x(hi) - x(lo), 1.5)}%`, background: "var(--chart-temp)" }}
          aria-hidden
        />
      </div>
      <span className="w-9 shrink-0 text-[13px] font-semibold tabular-nums" aria-hidden>{fmtDeg(hi)}</span>
    </div>
  );
}
