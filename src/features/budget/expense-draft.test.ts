import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { checkDraft, draftToExpense, newExpenseDraft } from "./expense-draft";

const [, japan] = buildSeeds();
const draft = (over: Parameters<typeof newExpenseDraft>[2]) => newExpenseDraft(japan, null, { description: "Snacks", amount: "10", ...over });

describe("expense draft", () => {
  it("needs a real currency code and that currency's own rate", () => {
    expect(checkDraft(draft({}), "JPY").ok).toBe(true);
    expect(checkDraft(draft({ currency: "US" }), "JPY")).toMatchObject({ reason: "currency" });
    expect(checkDraft(draft({ currency: "" }), "JPY")).toMatchObject({ reason: "currency" });
    // a new foreign expense waits for its rate: it used to start at 1 to 1
    expect(checkDraft(draft({ currency: "USD" }), "JPY")).toMatchObject({ reason: "rate" });
    expect(checkDraft(draft({ currency: "USD", rate: "150" }), "JPY").ok).toBe(true);
  });
  it("refuses an amount smaller than the currency's smallest coin", () => {
    expect(checkDraft(draft({ amount: "0.004", currency: "SGD", rate: "110" }), "JPY")).toMatchObject({ reason: "amount" });
    expect(checkDraft(draft({ amount: "0.4" }), "JPY")).toMatchObject({ reason: "amount" });
  });
  it("reads a rate typed with thousands", () => {
    expect(draftToExpense(draft({ currency: "USD", rate: "1,365.5" }), "t", "KRW").fxRate).toBe(1365.5);
  });
});
