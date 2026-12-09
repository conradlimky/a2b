import { tempColour } from "@/lib/sky";

/** A small −14…14 °C bar with the day's low→high span; the tick marks 0 °C. */
export function Thermo({ lo, hi }: { lo: number; hi: number }) {
  const P = (v: number) => Math.min(100, Math.max(0, ((v + 14) / 28) * 100));
  return (
    <span aria-hidden className="relative inline-block h-[6px] w-[54px] rounded-full bg-sunk align-middle">
      <i
        className="absolute top-0 h-full rounded-full"
        style={{ left: `${P(lo)}%`, width: `${Math.max(4, P(hi) - P(lo))}%`, background: `linear-gradient(90deg, ${tempColour(lo)}, ${tempColour(hi)})` }}
      />
      <s className="absolute -top-[2px] h-[10px] w-px bg-mute/60" style={{ left: `${P(0)}%` }} />
    </span>
  );
}
