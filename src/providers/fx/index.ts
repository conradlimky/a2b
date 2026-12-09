/** Exchange rates. The rate used is stored with each expense, so history never changes. */
export interface FxRate {
  from: string;
  to: string;
  date: string;
  /** 1 unit of `from` in `to` */
  rate: number;
  source: string;
}

export interface FxProvider {
  readonly id: string;
  rate(from: string, to: string, date: string): Promise<FxRate>;
}

/** Fixed units per 1 USD (approximate, Dec 2026). Mock only: never shown as a real rate. */
const PER_USD: Record<string, number> = {
  USD: 1,
  SGD: 1.34,
  KRW: 1365,
  JPY: 150,
  EUR: 0.92,
  GBP: 0.79,
  AUD: 1.52,
  MYR: 4.45,
  CNY: 7.2,
  HKD: 7.8,
  TWD: 32,
  THB: 34,
};

export const mockFx: FxProvider = {
  id: "mock",
  async rate(from, to, date) {
    const a = PER_USD[from];
    const b = PER_USD[to];
    if (!a || !b) throw new Error(`mock fx has no rate for ${from}→${to}`);
    return { from, to, date, rate: b / a, source: "mock (fixed table)" };
  },
};

/** Frankfurter (European Central Bank reference rates). Free, no key. */
export const frankfurterFx: FxProvider = {
  id: "frankfurter",
  async rate(from, to, date) {
    if (from === to) return { from, to, date, rate: 1, source: "identity" };
    const r = await fetch(`https://api.frankfurter.dev/v1/${date}?base=${from}&symbols=${to}`);
    if (!r.ok) throw new Error(`frankfurter ${r.status}`);
    const j = (await r.json()) as { date: string; rates: Record<string, number> };
    const rate = j.rates[to];
    if (!rate) throw new Error(`frankfurter has no ${from}→${to}`);
    return { from, to, date: j.date, rate, source: "Frankfurter (ECB)" };
  },
};
