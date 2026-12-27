/**
 * The wall of the baggage hall: a long window onto the airfield, under the real sky at the sun
 * slider's height. `--foot` (set by the page) is where the belt's cards begin, so it always sits on the belt.
 */
import type { Ref } from "react";
import { cn } from "@/lib/utils";

const INK = "#14163a";

/** an airliner, nose to the left, 420 × 150 */
function Plane({ tail }: { tail: string }) {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M330 62L372 -14H410L396 62Z" fill={tail} />
      <path d="M8 86Q18 54 74 52H350Q398 54 414 62Q392 92 330 104H62Q14 104 8 86Z" fill="#fff" />
      <path d="M10 88Q40 90 120 90H352Q340 101 330 104H62Q20 104 10 88Z" fill={tail} />
      <path d="M28 70Q40 60 58 60V72H28Z" fill={INK} />
      <path d="M92 70H318" strokeDasharray="1 15" strokeWidth="9" />
      <path d="M352 74L424 60L434 66L376 86Z" fill="#fff" />
      <path d="M170 92L262 92L330 124L306 128Z" fill="#dfe4f4" />
      <rect x="176" y="106" width="64" height="26" rx="13" fill="#fff" />
      <path d="M84 104V126M268 126V130" />
      <circle cx="84" cy="132" r="9" fill={INK} />
      <circle cx="262" cy="134" r="10" fill={INK} />
    </g>
  );
}
const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M20 60A22 22 0 0 1 26 17A34 34 0 0 1 90 12A27 27 0 0 1 134 26A18 18 0 0 1 132 60Z" fill="color-mix(in oklab, #fff, var(--s2) var(--dusk))" />
);
/** the parked planes: where, and the colour of the tail */
const PARKED = [
  ["translate(200 64) scale(.88)", "#1f7fd6"],
  ["translate(772 60) scale(.92)", "#0f9d76"],
  ["translate(1790 72) scale(.8)", "#ff6a3c"],
  ["translate(2180 64) scale(.88)", "#7a4be0"],
];
const STARS = Array.from({ length: 46 }, (_, i) => [((i * 397) % 1000) / 10, ((i * 61) % 62) + 2, (i % 3) + 1.4]);

export function Hall({ ref, gone }: { ref: Ref<HTMLDivElement>; gone: boolean }) {
  return (
    <div ref={ref} aria-hidden className={cn("hall pointer-events-none absolute inset-x-0 -z-10 transition-opacity duration-300", gone && "opacity-0")}>
      <div className="absolute inset-0 overflow-hidden" style={{ background: "linear-gradient(var(--s1), var(--s2) 22%, var(--s3) 42%, var(--s4) 60%, var(--s5) 74%, var(--s6) 88%)" }}>
        <div className="absolute inset-0" style={{ opacity: "var(--stars)" }}>
          {STARS.map(([x, y, r], i) => (
            <i key={i} className="absolute rounded-full bg-white" style={{ left: `${x}%`, top: `${y}%`, width: r, height: r }} />
          ))}
        </div>
        {/* two copies side by side, so the drift never shows a seam */}
        <svg className="hall-drift absolute top-0 left-0 h-[190px] w-[3200px] max-w-none opacity-90" viewBox="0 0 3200 190">
          {[0, 1600].map((x) => (
            <g key={x} transform={`translate(${x} 0)`}>
              <Cloud x={90} y={56} s={1.1} />
              <Cloud x={470} y={16} s={0.7} />
              <Cloud x={760} y={74} s={0.85} />
              <Cloud x={1130} y={28} s={1.25} />
              <Cloud x={1420} y={92} s={0.6} />
            </g>
          ))}
        </svg>
        <svg className="hall-flight absolute top-[34%] left-0 w-[132px] overflow-visible" style={{ filter: "brightness(calc(100% - var(--dusk) * 0.6))" }} viewBox="0 -20 440 170">
          <g transform="translate(430 0) scale(-1 1)">
            <Plane tail="#ef2f86" />
          </g>
        </svg>
        <div className="absolute inset-x-0 bottom-0 h-10 bg-[#7d86a8]" />
        <svg className="absolute bottom-9 left-1/2 h-[230px] w-[2400px] max-w-none -translate-x-1/2" viewBox="0 0 2400 230">
          <path d="M0 120Q150 60 300 104T620 84T900 110T1230 66T1560 108T1880 76T2160 104T2400 84V230H0Z" fill="var(--ridge1)" />
          <path d="M0 150Q200 112 420 140T860 128T1300 146T1720 122T2100 146T2400 130V230H0Z" fill="var(--ridge2)" />
          <rect y="158" width="2400" height="72" fill="#7d86a8" />
          <path d="M0 160H2400" stroke={INK} strokeWidth="5" />
          <path d="M0 184H2400" stroke="#ffd23f" strokeWidth="6" strokeDasharray="46 30" />
          <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
            <g transform="translate(-110 0)">
              <path d="M1668 160L1676 62H1712L1720 160Z" fill="#fff" />
              <path d="M1648 26H1740L1728 64H1660Z" fill="#7cc8ff" />
              <path d="M1642 14H1746V28H1642Z" fill="#ff6a3c" />
              <path d="M1694 14V-14" />
            </g>
            <path d="M560 160V104Q640 66 720 104V160Z" fill="#b9a5ff" />
            <path d="M590 160V122H690V160M624 122V160M657 122V160" fill="#fff" />
          </g>
          {PARKED.map(([at, tail]) => (
            <g key={tail} transform={at}>
              <Plane tail={tail} />
            </g>
          ))}
        </svg>
        {/* dusk falls over the airfield, then its lights come on */}
        <div className="absolute inset-x-0 bottom-0 h-[266px] bg-[#0b0e1f] mask-t-from-55%" style={{ opacity: "calc(var(--dusk) * 0.8)" }} />
        <svg className="absolute bottom-9 left-1/2 h-[230px] w-[2400px] max-w-none -translate-x-1/2" style={{ opacity: "var(--stars)" }} viewBox="0 0 2400 230">
          <path d="M20 206H2400" stroke="#7cc8ff" strokeWidth="9" strokeLinecap="round" strokeDasharray="0.1 60" />
          <path d="M1548 34H1622L1614 56H1556ZM596 128H684V154H596Z" fill="var(--win)" />
          {PARKED.map(([at]) => (
            <path key={at} transform={at} d="M92 70H318" stroke="var(--win)" strokeWidth="9" strokeLinecap="round" strokeDasharray="1 15" />
          ))}
        </svg>
      </div>
      {/* the frame: white bars with an ink line either side */}
      <div className="hall-bars absolute inset-0 border-y-[2.5px] border-edge" />
    </div>
  );
}
