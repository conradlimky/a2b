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

/** Fixed units per 1 USD (approximate, Dec 2026), one for every currency offered. Mock only: never shown as a real rate. */
const PER_USD: Record<string, number> = {
  USD: 1, SGD: 1.34, KRW: 1365, JPY: 150, EUR: 0.92, GBP: 0.79, AUD: 1.52, NZD: 1.68, CAD: 1.38, CHF: 0.88,
  CNY: 7.2, HKD: 7.8, TWD: 32, MYR: 4.45, THB: 34, IDR: 16000, VND: 25400, PHP: 58, INR: 84, AED: 3.6725,
  TRY: 35, MXN: 18.5, MOP: 8.03, KHR: 4050,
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

/**
 * Frankfurter v2 (central banks' reference rates, blended; covers TWD, VND, AED, MOP and KHR, which
 * v1's European Central Bank list did not). Free, no key.
 */
export const frankfurterFx: FxProvider = {
  id: "frankfurter",
  async rate(from, to, date) {
    if (from === to) return { from, to, date, rate: 1, source: "identity" };
    const ask = async (on: string) => {
      const r = await fetch(`https://api.frankfurter.dev/v2/rates?base=${from}&quotes=${to}${on}`);
      if (!r.ok) throw new Error(`frankfurter ${r.status}`);
      return ((await r.json()) as { date: string; quote: string; rate: number }[]).find((x) => x.quote === to);
    };
    // a day with no rate yet (an expense planned ahead) answers with an empty list: take the newest
    const j = (await ask(`&date=${date}`)) ?? (await ask(""));
    if (!j?.rate) throw new Error(`frankfurter has no ${from}→${to}`);
    return { from, to, date: j.date, rate: j.rate, source: "Frankfurter" };
  },
};
