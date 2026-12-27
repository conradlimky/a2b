import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gentleSource } from "./gentle";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a gentle source", () => {
  it("sends one request at a time with a pause between, and asks the same thing once", async () => {
    const sent: [string, number][] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => (sent.push([u, Date.now()]), new Response(JSON.stringify({ u })))));
    const s = gentleSource({ gapMs: 1000 });
    const all = Promise.all([s.ask("a"), s.ask("a"), s.ask("b"), s.ask("c")]);
    await vi.runAllTimersAsync();
    expect(await all).toEqual([{ u: "a" }, { u: "a" }, { u: "b" }, { u: "c" }]);
    expect(sent.map(([u]) => u)).toEqual(["a", "b", "c"]);
    expect(sent[1][1] - sent[0][1]).toBeGreaterThanOrEqual(1000);
    expect(s.peek("b")).toEqual({ u: "b" });
  });

  it("leaves a server that refuses alone for a while, then tries again", async () => {
    const fetch = vi.fn(async () => new Response("no", { status: 429 }));
    vi.stubGlobal("fetch", fetch);
    const s = gentleSource({ restMs: 5000 });
    expect([await s.ask("a"), await s.ask("b")]).toEqual([null, null]);
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5001);
    await s.ask("a");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("can ask on after a dropped connection, but not after a refusal", async () => {
    const fetch = vi.fn(async () => Promise.reject(new TypeError("no signal")));
    vi.stubGlobal("fetch", fetch);
    const s = gentleSource({ restMs: 5000, lostMs: 0 });
    expect([await s.ask("a"), await s.ask("b")]).toEqual([null, null]);
    expect(fetch).toHaveBeenCalledTimes(2);
    const refuse = vi.fn(async () => new Response("no", { status: 403 }));
    vi.stubGlobal("fetch", refuse);
    await s.ask("a");
    await s.ask("b");
    expect(refuse).toHaveBeenCalledTimes(1);
  });
});
