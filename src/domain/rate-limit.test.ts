import { describe, expect, it } from "vitest";
import { AI_LIMIT, take, type Bucket } from "./rate-limit";

describe("token bucket", () => {
  it("allows a burst of ten, then refuses with a wait", () => {
    let b: Bucket | undefined;
    const oks = Array.from({ length: 11 }, () => {
      const r = take(b, 0, AI_LIMIT);
      b = r.bucket;
      return r;
    });
    expect(oks.filter((r) => r.ok)).toHaveLength(10);
    expect(oks[10]).toMatchObject({ ok: false, retryAfter: 30 });
  });
  it("refills one token every 30 seconds, up to the capacity", () => {
    const empty = { tokens: 0, at: 0 };
    expect(take(empty, 29_000, AI_LIMIT).ok).toBe(false);
    expect(take(empty, 30_000, AI_LIMIT).ok).toBe(true);
    expect(take(empty, 3_600_000, AI_LIMIT).remaining).toBe(9);
  });
});
