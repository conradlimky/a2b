/** Money on screen: trip-currency minor units shown in the trip currency, or in the home currency at the stored rate (D63). */
import { createElement } from "react";
import { create } from "zustand";
import { Money } from "./MoneyText";
import { fromMinor } from "@/domain/budget";
import type { Trip } from "@/domain/types";
import { fmtMoney } from "@/lib/format";

/** ¥ and ₩ alone; S$, US$… for the dollars (see fmtMoney) */
export const fmt = fmtMoney;

/** "Show in": the trip currency or the home currency (only when a rate is stored). */
export const useShowHome = create<{ home: boolean; set: (home: boolean) => void }>((set) => ({ home: false, set: (home) => set({ home }) }));

export function moneyFor(trip: Trip, home: boolean) {
  const useHome = home && !!trip.homeCurrency && !!trip.homeRate && trip.homeCurrency !== trip.currency;
  return {
    home: useHome,
    currency: useHome ? trip.homeCurrency! : trip.currency,
    /** trip-currency minor units → display text ("S$5,340.27" in the home view) */
    show: (minor: number) =>
      useHome ? fmt(fromMinor(minor, trip.currency) * trip.homeRate!, trip.homeCurrency!) : fmt(fromMinor(minor, trip.currency), trip.currency),
    /** the same as an element that swaps to the other currency on hover or focus (D63) */
    node: (minor: number) =>
      createElement(Money, useHome
        ? { amount: fromMinor(minor, trip.currency) * trip.homeRate!, currency: trip.homeCurrency! }
        : { amount: fromMinor(minor, trip.currency), currency: trip.currency }),
  };
}

/** Common codes offered first; any 3-letter code can be typed. */
export const CURRENCIES = ["SGD", "KRW", "JPY", "USD", "EUR", "GBP", "AUD", "MYR", "CNY", "HKD", "TWD", "THB"];
