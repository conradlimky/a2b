import { beforeEach, describe, expect, it } from "vitest";
import { balances, settleUp } from "@/domain/budget";
import type { Expense } from "@/domain/types";
import { JAPAN_TRIP_ID, SEOUL_TRIP_ID } from "@/seed";
import { RepoError } from "../types";
import { fixtureBackend } from ".";
import { setFixtureState } from "./store";

const { auth, repo } = fixtureBackend;
const as = (email: string) => auth.signInWithPassword(email, "");
const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "ok";
  } catch (e) {
    return e instanceof RepoError ? e.code : String(e);
  }
};
const trip = async () => (await repo.getTrip(JAPAN_TRIP_ID))!;

beforeEach(() => setFixtureState(null));

describe("fixture budget", () => {
  it("editors save expenses with a split that adds up; viewers can't", async () => {
    await as("ken@a2b.test");
    const b = await trip();
    const [maya, ken, priya] = b.members.map((m) => m.id);
    const e: Expense = {
      id: crypto.randomUUID(), tripId: JAPAN_TRIP_ID, description: "Taxi to Narita", amount: 9000, currency: "JPY", fxRate: 1,
      category: "transport", date: "2027-04-07", paidBy: ken, splitType: "exact",
      shares: [{ memberId: maya, value: 4000 }, { memberId: ken, value: 3000 }, { memberId: priya, value: 1000 }],
      itemId: b.items[0].id, reservationId: null,
    };
    expect(await code(repo.saveExpense(e))).toBe("invalid"); // 8,000 of 9,000
    await repo.saveExpense({ ...e, shares: [...e.shares.slice(0, 2), { memberId: priya, value: 2000 }] });
    expect((await trip()).expenses.find((x) => x.id === e.id)?.itemId).toBe(b.items[0].id);
    // someone from another trip can't be on it
    const seoul = (await repo.getTrip(SEOUL_TRIP_ID).catch(() => null));
    expect(seoul).toBeNull();
    expect(await code(repo.saveExpense({ ...e, paidBy: "not-on-this-trip" }))).toBe("invalid");

    await as("priya@a2b.test");
    expect(await code(repo.saveExpense({ ...e, description: "x" }))).toBe("forbidden");
    expect(await code(repo.deleteExpense(JAPAN_TRIP_ID, e.id))).toBe("forbidden");
  });

  it("recording the suggested repayments settles everyone", async () => {
    await as("maya@a2b.test");
    const b = await trip();
    for (const t of settleUp(balances(b)))
      await repo.addSettlement({ id: crypto.randomUUID(), tripId: JAPAN_TRIP_ID, fromMember: t.from, toMember: t.to, amount: t.amount, currency: "JPY", settledAt: new Date().toISOString() });
    const after = await trip();
    expect(after.settlements).toHaveLength(2);
    expect([...balances(after).values()].every((v) => v === 0)).toBe(true);
    expect(settleUp(balances(after))).toEqual([]);
    await repo.deleteSettlement(JAPAN_TRIP_ID, after.settlements[0].id);
    expect(settleUp(balances(await trip()))).toHaveLength(1);
    const feed = await repo.listActivity(JAPAN_TRIP_ID, 10);
    expect(feed.some((a) => a.entity === "settlements")).toBe(true);
  });
});
