"use client";
/** The row on top of a coloured ground: the logo with its sun slider (home link on inner pages) and round buttons. */
import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark, LogoWord } from "./Logo";
import { useSun } from "./sun-store";

export function GroundBar({ home = false, label, children, size = 44 }: { home?: boolean; label?: string; children?: ReactNode; size?: number }) {
  const night = useSun().altitude <= -1;
  const word = <LogoWord height={size} ink={night ? "#fff" : "#14163a"} live />;
  return (
    <div className="flex items-center justify-between gap-3">
      {home ? (
        <h1 className="flex items-center gap-2.5">{word}</h1>
      ) : (
        <div className="flex items-center gap-2.5">
          <Link href="/" aria-label={label ?? "A2B: all trips"} className="rounded-[13px] border-[2.5px] border-edge shadow-[0_3px_0_var(--edge)] transition-transform hover:-translate-y-0.5">
            <LogoMark size={size - 6} />
          </Link>
          {word}
        </div>
      )}
      {/* gives way only when the row is too narrow: a guide's badges then wrap instead of pushing the page wide */}
      {children && <div className="flex min-w-0 items-center gap-2">{children}</div>}
    </div>
  );
}
