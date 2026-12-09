import { describe, expect, it } from "vitest";
import { mockAi } from "@/providers/ai";
import { mockPlaces } from "@/providers/places/mock";
import { placeFromDetails } from "@/domain/item-ops";
import { buildSeeds } from "@/seed";
import { readContext, systemPrompt, tripContext } from "./context";
import { proposalDiff } from "./diff";
import { applyOps, buildProposal, proposalOps, type Resolve } from "./proposal";
import { AI_TOOLS, checkCall } from "./tools";
import { findDay, freeStretches } from "@/providers/ai/mock";

const seoul = () => buildSeeds()[0];
const resolve: Resolve = async (q, near) => {
  const d = await mockPlaces.resolveText(q, near);
  return d ? placeFromDetails(d) : null;
};
let n = 0;
const ids = () => `new-${++n}`;

async function ask(text: string) {
  const b = seoul();
  const { ctx, refs } = tripContext(b);
  const res = await mockAi.chat({ system: systemPrompt(ctx), messages: [{ role: "user", text }], tools: AI_TOOLS });
  const proposal = await buildProposal(b, res.toolCalls, refs, resolve);
  return { b, ctx, refs, res, proposal };
}

describe("trip context", () => {
  it("numbers days, puts Plan A first and gives stops short refs", () => {
    const { ctx, refs } = tripContext(seoul());
    const jan5 = ctx.days.find((d) => d.date === "2027-01-05")!;
    expect(jan5.weekday).toBe("Tue");
    expect(jan5.plans.map((p) => p.label)).toEqual(["A", "B"]);
    expect(ctx.days[0].plans[0].stops[0].ref).toBe("s1");
    expect(refs.size).toBe(seoul().items.length);
  });
  it("round-trips through the system prompt", () => {
    const { ctx } = tripContext(seoul());
    expect(readContext(systemPrompt(ctx))).toEqual(ctx);
  });
});

describe("tool call checks", () => {
  it("accepts well-formed calls and fills defaults", () => {
    expect(checkCall({ tool: "add_stop", input: { day: 3, query: "Gwangjang Market", start: "18:00" } })).toMatchObject({ plan: "A", stop: { start: "18:00", minutes: null } });
  });
  it("drops malformed ones", () => {
    expect(checkCall({ tool: "add_stop", input: { day: 0, query: "x" } })).toBeNull();
    expect(checkCall({ tool: "set_time", input: { stop: "s1", start: "25:00" } })).toBeNull();
    expect(checkCall({ tool: "drop_table", input: {} })).toBeNull();
  });
});

describe("mock assistant", () => {
  it("finds the day by date or number", () => {
    const { ctx } = tripContext(seoul());
    expect(findDay("Fill Sat 9 Jan around existing stops", ctx.days)?.date).toBe("2027-01-09");
    expect(findDay("plan b for jan 5", ctx.days)?.date).toBe("2027-01-05");
    expect(findDay("day 2 please", ctx.days)?.n).toBe(2);
    expect(findDay("hello", ctx.days)).toBeNull();
  });
  it("sees Sat 9 Jan's only free stretch: the evening after Tosokchon", () => {
    const { ctx } = tripContext(seoul());
    const stops = ctx.days.find((d) => d.date === "2027-01-09")!.plans[0].stops;
    expect(freeStretches(stops).map((g) => [g.from, g.to, g.anchor?.name])).toEqual([[20 * 60 + 35, 22 * 60, "Tosokchon"]]);
  });
  it("'Fill Sat 9 Jan around existing stops' proposes a timed stop, resolved through places", async () => {
    const { b, proposal, res } = await ask("Fill Sat 9 Jan around existing stops");
    expect(res.usage.inputTokens).toBeGreaterThan(500);
    expect(proposal.skipped).toEqual([]);
    expect(proposal.changes).toHaveLength(1);
    const c = proposal.changes[0];
    expect(c).toMatchObject({ kind: "add", start: "20:35", minutes: 60, place: { name: "Seochon Village" } });
    expect(c.kind === "add" && c.place.placeRef).toMatch(/^mock:/);
    const ops = proposalOps(b, proposal, ids);
    const diff = proposalDiff(b, ops);
    expect(diff).toHaveLength(1);
    expect(diff[0].date).toBe("2027-01-09");
    const rows = diff[0].plans[0].rows;
    expect(rows.at(-1)).toMatchObject({ name: "Seochon Village", state: "add", time: "20:35" });
    expect(rows.filter((r) => r.state === "same")).toHaveLength(8);
  });
  it("building and rejecting a proposal leaves the trip as it was", async () => {
    const { b } = await ask("Fill Sat 9 Jan around existing stops");
    expect(b).toEqual(seoul());
  });
  it("proposes a Plan B for a day as a new plan with indoor stops", async () => {
    const { b, proposal } = await ask("Propose a Plan B for Sat 9 Jan");
    expect(proposal.changes).toHaveLength(1);
    const ops = proposalOps(b, proposal, ids);
    expect(ops.plans).toHaveLength(1);
    expect(ops.plans[0]).toMatchObject({ label: "B", title: "Indoor backup", isPrimary: false });
    expect(ops.add.map((i) => i.dayPlanId)).toEqual([ops.plans[0].id, ops.plans[0].id, ops.plans[0].id]);
    expect(ops.add.map((i) => i.startTime)).toEqual(["10:00", "12:30", "15:00"]);
    const after = applyOps(b, ops);
    expect(after.plans.length).toBe(b.plans.length + 1);
    expect(proposalDiff(b, ops)[0].plans[0]).toMatchObject({ isNew: true, label: "B" });
  });
});

describe("proposal ops", () => {
  it("moves, retimes and removes by ref, in time order, and skips locked or unknown stops", async () => {
    const b = seoul();
    const { refs, ctx } = tripContext(b);
    const jan9 = ctx.days.find((d) => d.date === "2027-01-09")!;
    const palace = jan9.plans[0].stops.find((s) => s.name === "Gyeongbokgung Palace")!.ref;
    const tosok = jan9.plans[0].stops.find((s) => s.name === "Tosokchon")!.ref;
    const p = await buildProposal(b, [
      { tool: "set_time", input: { stop: palace, start: "08:00" } },
      { tool: "remove_stop", input: { stop: tosok } },
      { tool: "remove_stop", input: { stop: "s9999" } },
      { tool: "move_stop", input: { stop: palace, day: 99 } },
    ], refs, resolve);
    expect(p.skipped.map((s) => s.key)).toEqual(["noStop", "noDay"]);
    const ops = proposalOps(b, p, ids);
    const after = applyOps(b, ops);
    const plan = b.plans.find((x) => x.dayId === b.days.find((d) => d.date === "2027-01-09")!.id && x.isPrimary)!;
    const order = after.items.filter((i) => i.dayPlanId === plan.id).sort((x, y) => (x.sortKey < y.sortKey ? -1 : 1)).map((i) => i.name);
    expect(order[0]).toBe("Gyeongbokgung Palace");
    expect(order).not.toContain("Tosokchon");
    const rows = proposalDiff(b, ops)[0].plans[0].rows;
    expect(rows.find((r) => r.name === "Tosokchon")?.state).toBe("remove");
    expect(rows.find((r) => r.name === "Gyeongbokgung Palace")).toMatchObject({ state: "time", time: "08:00", was: "14:15" });
  });
});
