import { describe, expect, it } from "vitest";
import type { OutboxEntry } from "./db";
import { OfflineError } from "./network";
import { replayEntries } from "./replay";

const entry = (seq: number, method: string): OutboxEntry => ({ seq, uid: "u", tripId: "t", calls: [{ method, args: [seq] }], createdAt: seq });

describe("outbox replay", () => {
  it("sends oldest first, drops refused changes, and stops when the connection goes", async () => {
    const ran: string[] = [];
    const removed: number[] = [];
    const run = async (c: { method: string; args: unknown[] }) => {
      ran.push(`${c.method}:${c.args[0]}`);
      if (c.method === "refuse") throw new Error("new row violates row-level security policy");
      if (c.method === "offline") throw new OfflineError();
    };
    const r = await replayEntries([entry(3, "offline"), entry(1, "move"), entry(2, "refuse"), entry(4, "later")], run, async (e) => {
      removed.push(e.seq!);
    });
    expect(ran).toEqual(["move:1", "refuse:2", "offline:3"]);
    expect(r.sent.map((e) => e.seq)).toEqual([1]);
    expect(r.refused.map((x) => x.entry.seq)).toEqual([2]);
    expect(r.stopped).toBe(true);
    // 3 and 4 stay in the outbox
    expect(removed).toEqual([1, 2]);
  });
});
