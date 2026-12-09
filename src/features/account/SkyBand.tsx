"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark, LogoWord } from "@/design/Logo";
import { SkyScene } from "@/design/SkyScene";
import { Drift } from "@/design/SnowCap";

/** The sky header used by home, sign-in and settings: logo (with the sun slider) and actions. */
export function SkyBand({
  seed,
  size = 56,
  actions,
  children,
  home = false,
}: {
  seed: string;
  size?: number;
  actions?: ReactNode;
  children?: ReactNode;
  home?: boolean;
}) {
  const logo = (
    <>
      <LogoMark size={size} />
      <LogoWord height={size} live />
    </>
  );
  return (
    <header className="relative isolate overflow-hidden bg-[var(--s2)] px-[max(5vw,16px)] pt-6 pb-24 text-bandink">
      <div className="absolute inset-0 -z-10">
        <SkyScene seed={seed} plain />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        {home ? (
          <h1 className="flex items-center gap-3">{logo}</h1>
        ) : (
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="A2B: all trips" className="rounded-lg">
              <LogoMark size={size} />
            </Link>
            <LogoWord height={size} live />
          </div>
        )}
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
      <Drift seed={seed} />
    </header>
  );
}
