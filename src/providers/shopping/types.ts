import type { LatLng } from "@/lib/geo";

/** Where to buy a thing in a country, what it costs there, deals, and the tourist tax refund. */
export interface Shop {
  name: string;
  /** what local map apps know it by */
  local?: string;
}

export interface ShoppingTip {
  shops: Shop[];
  /** what one costs, low to high, in the country's currency; `per` = what "one" is */
  price: { low: number; high: number; currency: string; per: string } | null;
  deals: string[];
}

export interface TaxRefund {
  /** least to spend in one shop; null when the rule is only known in words */
  min: number | null;
  currency: string | null;
  how: string[];
}

export interface Hire {
  notes: string[];
  /** what a day costs, with what's in it */
  price: { amount: number; currency: string; per: string } | null;
}

export interface ShoppingProvider {
  readonly id: string;
  tip(q: { text: string; country: string | null }): Promise<ShoppingTip>;
  refund(country: string | null): TaxRefund | null;
  /** known branches of a shop in the cities loaded so far, by the name `tip` gives it; not all there are */
  branches(shop: string): LatLng[];
  /** what's known about hiring kit at a place */
  hire(place: string): Hire | null;
}
