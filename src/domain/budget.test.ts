import { describe, expect, it } from "vitest";
import { buildJapanSeed } from "@/seed/japan";
import { buildSeoulSeed } from "@/seed/seoul";
import { balances, decimals, expenseMinor, owed, parseAmount, plannedCosts, settleUp, splitMinor, splitProblem, summarise } from "./budget";
import type { Expense } from "./types";

const ex = (over: Partial<Expense>): Expense => ({
  id: "x", tripId: "t", description: "", amount: 100, currency: "SGD", fxRate: 1, category: "food", date: "2027-01-01",
  paidBy: "a", splitType: "equal", shares: [{ memberId: "a", value: 1 }, { memberId: "b", value: 1 }, { memberId: "c", value: 1 }],
  itemId: null, reservationId: null, ...over,
});
const sum = (m: Map<string, number>) => [...m.values()].reduce((s, v) => s + v, 0);

describe("splits add up exactly", () => {
  it("S$100 three ways is 33.34 + 33.33 + 33.33", () => {
    const o = owed(ex({}), "SGD");
    expect([...o.values()]).toEqual([3334, 3333, 3333]);
    expect(sum(o)).toBe(10000);
  });

  it("every split type, odd totals and rates, never loses or invents a unit", () => {
    for (const amount of [1, 7, 99.99, 1234.57, 64000]) {
      for (const [splitType, values] of [["equal", [1, 1, 0]], ["shares", [3, 2, 2]], ["percent", [33.3, 33.3, 33.4]], ["exact", [amount, 0, 0]]] as const) {
        const e = ex({ amount, fxRate: 112.4, splitType, shares: values.map((value, i) => ({ memberId: "abc"[i], value })) });
        expect(sum(owed(e, "JPY"))).toBe(expenseMinor(e, "JPY"));
      }
    }
    expect(splitMinor(10, [{ id: "a", w: 0 }])).toEqual(new Map());
    expect(decimals("KRW")).toBe(0);
    expect(decimals("SGD")).toBe(2);
  });

  it("explains a split that doesn't add up", () => {
    expect(splitProblem(ex({ splitType: "exact", shares: [{ memberId: "a", value: 60 }, { memberId: "b", value: 30 }] }))).toEqual({ kind: "exact", diff: 10 });
    expect(splitProblem(ex({ splitType: "percent", shares: [{ memberId: "a", value: 50 }, { memberId: "b", value: 40 }] }))).toEqual({ kind: "percent", diff: 10 });
    expect(splitProblem(ex({ shares: [{ memberId: "a", value: 0 }] }))).toEqual({ kind: "nobody" });
    expect(splitProblem(ex({ splitType: "exact", shares: [{ memberId: "a", value: 66.67 }, { memberId: "b", value: 33.33 }] }))).toBeNull();
  });
});

describe("Japan seed", () => {
  const b = buildJapanSeed();
  const [maya, ken, priya] = b.members.map((m) => m.id);

  it("settles up as worked out by hand", () => {
    // Paid: Maya S$3,720×112.4 = ¥418,128 + 21,000 + 7,800 = ¥446,928; Ken 64,000 + 41,790 + 4,500 = ¥110,290;
    // Priya 58,000 + 9,600 = ¥67,600. Owed: Maya ¥212,224, Ken ¥207,897, Priya ¥204,697 (equal splits give the
    // spare yen to the first person: 64,000 → 21,334/21,333/21,333).
    const bal = balances(b);
    expect(bal.get(maya)).toBe(234_704);
    expect(bal.get(ken)).toBe(-97_607);
    expect(bal.get(priya)).toBe(-137_097);
    expect(settleUp(bal)).toEqual([
      { from: priya, to: maya, amount: 137_097 },
      { from: ken, to: maya, amount: 97_607 },
    ]);
  });

  it("a recorded repayment shrinks what's left", () => {
    const after = balances({ ...b, settlements: [{ id: "s", tripId: b.trip.id, fromMember: ken, toMember: maya, amount: 97_607, currency: "JPY", settledAt: "" }] });
    expect(settleUp(after)).toEqual([{ from: priya, to: maya, amount: 137_097 }]);
  });

  it("uses each expense's stored rate: new rates don't change history", () => {
    const before = summarise(b).spent;
    const moved = { ...b, trip: { ...b.trip, homeRate: 0.5 } };
    expect(summarise(moved).spent).toBe(before);
    expect(balances(moved)).toEqual(balances(b));
    expect(expenseMinor(b.expenses[0], "JPY")).toBe(418_128);
  });
});

describe("Seoul seed", () => {
  it("ski costs total ₩190,000 (2 × ₩71,950 lift + ₩30,000 helmet + ₩16,000 train and bus)", () => {
    const b = buildSeoulSeed();
    const lift = plannedCosts(b).filter((p) => p.label.startsWith("Konjiam Resort"));
    const extras = b.expenses.filter((e) => /helmet|Konjiam/i.test(e.description));
    const total = lift.reduce((s, p) => s + p.minor, 0) + extras.reduce((s, e) => s + expenseMinor(e, "KRW"), 0);
    expect(lift).toHaveLength(2);
    expect(total).toBe(189_900);
    expect(Math.round(total / 10_000) * 10_000).toBe(190_000);
  });

  it("a booking paid in the home currency counts, at the trip's home rate; one in another currency can't", () => {
    const b = buildJapanSeed();
    const flight = b.reservations.find((r) => r.currency === "SGD" && r.cost)!;
    const bare = { ...b, expenses: [] };
    expect(plannedCosts(bare).find((p) => p.id === flight.id)?.minor).toBe(Math.round(flight.cost! / b.trip.homeRate!));
    const eur = { ...bare, reservations: b.reservations.map((r) => (r.id === flight.id ? { ...r, currency: "EUR" } : r)) };
    expect(plannedCosts(eur).some((p) => p.id === flight.id)).toBe(false);
  });

  it("splits the totals by day and category", () => {
    const s = summarise(buildSeoulSeed());
    expect(s.spent).toBe(164_000);
    expect(s.byDay.reduce((n, d) => n + d.spent + d.planned, 0)).toBe(s.spent + s.planned);
    expect(Object.values(s.byCategory).reduce((n, c) => n + c.spent + c.planned, 0)).toBe(s.spent + s.planned);
  });
});

describe("CSV", () => {
  it("one row per expense with each person's share, quoted where needed", async () => {
    const { expensesCsv } = await import("./budget-csv");
    const b = buildJapanSeed();
    const lines = expensesCsv({ ...b, expenses: [...b.expenses, ex({ id: "q", description: '=HYPERLINK("x"), "quoted"', paidBy: b.members[0].id, currency: "JPY", amount: 3, date: "2027-04-08",
      shares: b.members.map((m) => ({ memberId: m.id, value: 1 })) })] }).trim().split("\r\n");
    expect(lines[0]).toBe("Date,Description,Category,Amount,Currency,Rate,Amount (JPY),Paid by,Split,Maya owes (JPY),Ken owes (JPY),Priya owes (JPY)");
    expect(lines).toHaveLength(10);
    expect(lines[1]).toBe("2027-01-15,\"Flights, 3 people\",transport,3720.00,SGD,112.4,418128,Maya,equal,139376,139376,139376");
    expect(lines.at(-1)).toBe(`2027-04-08,"'=HYPERLINK(""x""), ""quoted""",food,3,JPY,1,3,Maya,equal,1,1,1`);
  });
});

describe("typed amounts", () => {
  it("reads thousands separators and refuses anything that isn't a plain number", () => {
    expect(["1,234", "1 234.50", "12.5", ".5", "1000000", " 7 "].map(parseAmount)).toEqual([1234, 1234.5, 12.5, 0.5, 1000000, 7]);
    for (const bad of ["", " ", ".", "1e9", "-50", "12,5", "1,23,456", "abc", "Infinity", "0x10"]) expect(parseAmount(bad), bad).toBeNaN();
  });
});
