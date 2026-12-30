import { afterEach, describe, expect, it, vi } from "vitest";
import { frankfurterFx } from ".";

/** Answers recorded from api.frankfurter.dev/v2 on 30/12/26. */
const RECORDED: Record<string, unknown> = {
  "base=SGD&quotes=TWD&date=2026-12-24": [{ date: "2026-12-24", base: "SGD", quote: "TWD", rate: 25.432 }],
  "base=SGD&quotes=VND&date=2026-12-24": [{ date: "2026-12-24", base: "SGD", quote: "VND", rate: 20038 }],
  "base=SGD&quotes=AED&date=2026-12-24": [{ date: "2026-12-24", base: "SGD", quote: "AED", rate: 2.8252 }],
  "base=SGD&quotes=MOP&date=2026-12-24": [{ date: "2026-12-24", base: "SGD", quote: "MOP", rate: 6.2138 }],
  "base=SGD&quotes=KHR&date=2026-12-24": [{ date: "2026-12-24", base: "SGD", quote: "KHR", rate: 3139.08 }],
  "base=KRW&quotes=SGD&date=2026-12-26": [{ date: "2026-12-26", base: "KRW", quote: "SGD", rate: 0.00097213 }],
  "base=KRW&quotes=SGD&date=2027-03-01": [],
  "base=KRW&quotes=SGD": [{ date: "2026-12-30", base: "KRW", quote: "SGD", rate: 0.0009746 }],
};

describe("Frankfurter rates", () => {
  const asked: string[] = [];
  const stub = () =>
    vi.stubGlobal("fetch", async (url: string) => {
      asked.push(url);
      const [path, query] = url.split("?");
      if (path !== "https://api.frankfurter.dev/v2/rates") return new Response("", { status: 404 });
      // an unknown code is refused, as the service does
      return query in RECORDED ? Response.json(RECORDED[query]) : Response.json({ status: 422, message: "invalid currency" }, { status: 422 });
    });
  afterEach(() => {
    vi.unstubAllGlobals();
    asked.length = 0;
  });

  it("covers the currencies the cities need", async () => {
    stub();
    for (const [to, rate] of [["TWD", 25.432], ["VND", 20038], ["AED", 2.8252], ["MOP", 6.2138], ["KHR", 3139.08]] as const)
      expect(await frankfurterFx.rate("SGD", to, "2026-12-24")).toEqual({ from: "SGD", to, date: "2026-12-24", rate, source: "Frankfurter" });
  });
  it("takes the newest rate for a day that has none yet", async () => {
    stub();
    expect(await frankfurterFx.rate("KRW", "SGD", "2026-12-26")).toMatchObject({ date: "2026-12-26", rate: 0.00097213 });
    expect(await frankfurterFx.rate("KRW", "SGD", "2027-03-01")).toMatchObject({ date: "2026-12-30", rate: 0.0009746 });
  });
  it("asks nothing for the same currency and fails for one it doesn't know", async () => {
    stub();
    expect((await frankfurterFx.rate("SGD", "SGD", "2026-12-24")).rate).toBe(1);
    expect(asked).toEqual([]);
    await expect(frankfurterFx.rate("SGD", "XXQ", "2026-12-24")).rejects.toThrow("frankfurter 422");
  });
});
