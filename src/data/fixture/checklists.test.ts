import { beforeEach, describe, expect, it } from "vitest";
import { stillToBuy } from "@/domain/checklist-ops";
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

beforeEach(() => setFixtureState(null));

describe("fixture checklists", () => {
  it("editors add, tick and assign; viewers can't; nothing crosses trips", async () => {
    await as("ken@a2b.test");
    const b = (await repo.getTrip(JAPAN_TRIP_ID))!;
    const list = b.checklists[0];
    const ken = b.members.find((m) => m.displayName === "Ken")!.id;
    const item = { id: crypto.randomUUID(), text: "Pocket wifi", done: false, assigneeId: ken, amount: 4200, currency: "JPY", sortKey: "zz" };
    expect(await code(repo.saveChecklistItem(JAPAN_TRIP_ID, list.id, item))).toBe("ok");
    expect(await code(repo.saveChecklistItem(JAPAN_TRIP_ID, list.id, { ...item, done: true }))).toBe("ok");
    const after = (await repo.getTrip(JAPAN_TRIP_ID))!.checklists[0].items.find((i) => i.id === item.id);
    expect(after).toMatchObject({ done: true, assigneeId: ken, amount: 4200 });
    expect(await code(repo.saveChecklistItem(JAPAN_TRIP_ID, list.id, { ...item, id: crypto.randomUUID(), assigneeId: crypto.randomUUID() }))).toBe("invalid");
    expect(await code(repo.saveChecklistItem(JAPAN_TRIP_ID, list.id, { ...item, shop: "x".repeat(200) }))).toBe("ok");
    expect(await code(repo.saveChecklistItem(JAPAN_TRIP_ID, list.id, { ...item, shop: "x".repeat(201) }))).toBe("invalid");
    expect(await code(repo.saveChecklist({ id: crypto.randomUUID(), tripId: JAPAN_TRIP_ID, dayId: null, title: "Day bag", kind: "packing", sortKey: "b0" }))).toBe("ok");

    await as("priya@a2b.test");
    expect(await code(repo.saveChecklistItem(JAPAN_TRIP_ID, list.id, { ...item, id: crypto.randomUUID() }))).toBe("forbidden");
  });

  it("Seoul's to-buy list prices what's left to buy", async () => {
    await as("you@a2b.test");
    const b = (await repo.getTrip(SEOUL_TRIP_ID))!;
    const left = stillToBuy(b.checklists[0]);
    expect(left.get("KRW")).toBe(143900 + 20000 + 30000);
    expect(left.get("USD")).toBe(495);
  });
});

describe("priced text", () => {
  it("reads a price after the last comma", async () => {
    const { parsePriced } = await import("@/domain/checklist-ops");
    expect(parsePriced("Crampons (aijen), ₩20,000", "KRW")).toEqual({ text: "Crampons (aijen)", amount: 20000, currency: "KRW" });
    expect(parsePriced("Pocket wifi, 4200 JPY", "SGD")).toEqual({ text: "Pocket wifi", amount: 4200, currency: "JPY" });
    expect(parsePriced("Sunscreen, 12.5", "SGD")).toEqual({ text: "Sunscreen", amount: 12.5, currency: "SGD" });
    // "$" is the trip's own dollar and "¥" a yuan trip's yuan; elsewhere they stay US dollars and yen
    expect(parsePriced("Ticket, $495", "KRW").currency).toBe("USD");
    expect(parsePriced("Octopus card, $150", "HKD").currency).toBe("HKD");
    expect(parsePriced("EasyCard, $100", "TWD").currency).toBe("TWD");
    expect(parsePriced("Metro card, ¥20", "CNY").currency).toBe("CNY");
    expect(parsePriced("Suica, ¥2,000", "SGD").currency).toBe("JPY");
    expect(parsePriced("Sim card, ฿299", "SGD")).toEqual({ text: "Sim card", amount: 299, currency: "THB" });
    expect(parsePriced("Grab, ₫35,000", "VND")).toEqual({ text: "Grab", amount: 35000, currency: "VND" });
    expect(parsePriced("Jeepney, ₱13", "PHP").currency).toBe("PHP");
    expect(parsePriced("Check knps.or.kr the night before Seoraksan (5 Jan, if you skip class)", "KRW").amount).toBeNull();
  });
});
