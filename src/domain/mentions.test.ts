import { describe, expect, it } from "vitest";
import type { Member } from "./types";
import { findMentions, mentionParts, mentionQuery } from "./mentions";

const m = (id: string, displayName: string, status: Member["status"] = "active"): Member =>
  ({ id, tripId: "t", userId: id, displayName, inviteEmail: null, role: "editor", status });
const people = [m("k", "Ken"), m("kl", "Ken Lee"), m("p", "Priya"), m("x", "Xavier", "pending")];

describe("mentions", () => {
  it("finds the longest matching name, at word boundaries, once each", () => {
    expect(findMentions("@Ken Lee and @Priya, also @Priya", people)).toEqual(["kl", "p"]);
    expect(findMentions("@Kenny is not Ken; email ken@Ken", people)).toEqual([]);
    expect(findMentions("@Xavier is only invited", people)).toEqual([]);
  });
  it("splits a comment for highlighting", () => {
    expect(mentionParts("Hi @Ken!", people)).toEqual([{ text: "Hi " }, { text: "@Ken", memberId: "k" }, { text: "!" }]);
  });
  it("reads the @query before the cursor", () => {
    expect(mentionQuery("ask @Pr", 7)).toEqual({ start: 4, query: "Pr" });
    expect(mentionQuery("mail a@b", 8)).toBeNull();
    expect(mentionQuery("@", 1)).toEqual({ start: 0, query: "" });
  });
});
