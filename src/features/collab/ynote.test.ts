import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { applyEdit, FIELD, fromB64, loadInto, mapIndex, toB64 } from "./ynote";

/** Two clients wired together like the trip channel (updates both ways). */
function pair() {
  const a = new Y.Doc();
  const b = new Y.Doc();
  a.on("update", (u: Uint8Array, o: unknown) => o !== "remote" && Y.applyUpdate(b, u, "remote"));
  b.on("update", (u: Uint8Array, o: unknown) => o !== "remote" && Y.applyUpdate(a, u, "remote"));
  return [a, b] as const;
}

describe("shared notes", () => {
  it("two people typing at once both survive", () => {
    const a = new Y.Doc();
    const b = new Y.Doc();
    loadInto(a, null, "Bring: ");
    loadInto(b, null, "Bring: ");
    // offline at the same moment, then exchange updates
    applyEdit(a.getText(FIELD), "Bring: gloves");
    applyEdit(b.getText(FIELD), "Bring: T-money card\nBring: ");
    Y.applyUpdate(b, Y.encodeStateAsUpdate(a), "remote");
    Y.applyUpdate(a, Y.encodeStateAsUpdate(b), "remote");
    const text = a.getText(FIELD).toString();
    expect(text).toBe(b.getText(FIELD).toString());
    expect(text).toContain("gloves");
    expect(text).toContain("T-money card");
    // the seeded plain text appears once, not twice
    expect(text.match(/Bring: gloves/g)).toHaveLength(1);
  });

  it("keeps stored state and the cursor through remote edits", () => {
    const [a, b] = pair();
    applyEdit(a.getText(FIELD), "hello world");
    let delta: Parameters<typeof mapIndex>[0] = [];
    a.getText(FIELD).observe((e) => (delta = e.delta as typeof delta));
    applyEdit(b.getText(FIELD), ">> hello world");
    expect(mapIndex(delta, 6)).toBe(9); // after "hello " moves right by 3
    applyEdit(b.getText(FIELD), ">> world");
    expect(mapIndex(delta, 9)).toBe(3); // inside the deleted "hello " lands at its start
    const c = new Y.Doc();
    loadInto(c, toB64(Y.encodeStateAsUpdate(a)), "ignored");
    expect(c.getText(FIELD).toString()).toBe(">> world");
    expect(fromB64(toB64(new Uint8Array([0, 255, 7])))).toEqual(new Uint8Array([0, 255, 7]));
  });
});
