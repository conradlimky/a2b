import type { ReactNode } from "react";
import { SnowCap } from "@/design/SnowCap";

export function Section({
  title,
  seed,
  children,
}: {
  title: string;
  seed: string;
  children: ReactNode;
}) {
  return (
    <section
      className="relative rounded-[14px] border border-line bg-surface p-5"
      aria-label={title}
    >
      <SnowCap seed={seed} />
      <h2 className="a2b-title mb-3 text-[20px]">{title}</h2>
      {children}
    </section>
  );
}
