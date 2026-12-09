"use client";
/**
 * An amount on screen (D63). Hovering or focusing it swaps its own text to the other currency
 * (trip ↔ home, at the trip's stored rate) and back on leave; no tooltip and no approximation sign. The
 * aria-label always carries both values.
 */
import { createContext, useContext, useState, type ReactNode } from "react";
import type { Trip } from "@/domain/types";
import { fmtMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type Rates = Pick<Trip, "currency" | "homeCurrency" | "homeRate">;
const RatesCtx = createContext<Rates | null>(null);

export function MoneyRates({ trip, children }: { trip: Rates; children: ReactNode }) {
  return <RatesCtx.Provider value={trip}>{children}</RatesCtx.Provider>;
}

/** The same amount in the other currency, or null when the trip has no home rate for it. */
export function otherCurrency(r: Rates | null, amount: number, currency: string): { amount: number; currency: string } | null {
  if (!r?.homeCurrency || !r.homeRate || r.homeCurrency === r.currency) return null;
  if (currency === r.currency) return { amount: amount * r.homeRate, currency: r.homeCurrency };
  if (currency === r.homeCurrency) return { amount: amount / r.homeRate, currency: r.currency };
  return null;
}

interface Props {
  /** major units */
  amount: number;
  currency: string;
  className?: string;
  /** false inside another control (a button): hover still swaps, but it is not a tab stop */
  focusable?: boolean;
}

export function Money({ amount, currency, className, focusable = true }: Props) {
  const rates = useContext(RatesCtx);
  const [swapped, setSwapped] = useState(false);
  const main = fmtMoney(amount, currency);
  const other = otherCurrency(rates, amount, currency);
  if (!other) return <span className={cn("num", className)}>{main}</span>;
  const alt = fmtMoney(other.amount, other.currency);
  const on = () => setSwapped(true);
  const off = () => setSwapped(false);
  return (
    <span
      data-money={main}
      data-money-alt={alt}
      tabIndex={focusable ? 0 : undefined}
      role={focusable ? "note" : undefined}
      aria-label={`${main} (${alt})`}
      onMouseEnter={on}
      onMouseLeave={off}
      onFocus={on}
      onBlur={off}
      className={cn("num rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-action", swapped && "text-violet", className)}
    >
      {swapped ? alt : main}
    </span>
  );
}
