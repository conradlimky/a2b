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
  /** least to spend in one shop */
  min: number;
  currency: string;
  how: string[];
}

export interface ShoppingProvider {
  readonly id: string;
  tip(q: { text: string; country: string | null }): Promise<ShoppingTip>;
  refund(country: string | null): TaxRefund | null;
}
