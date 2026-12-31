import { expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { withNewIds } from "./trip-file-ids";
import { readTripFile, writeTripFile } from "./trip-file";

it("gives a file new ids that still add up, and leaves accounts and words alone", () => {
  for (const bundle of buildSeeds()) {
    const me = bundle.members[0].userId!;
    const old = bundle.trip.id;
    const item = bundle.items[0];
    const b = { ...bundle, attachments: [{ id: "at", tripId: old, reservationId: null, itemId: item.id, name: "a.png", path: `${old}/at-a.png`, mime: "image/png", size: 3, createdAt: "2026-12-31T00:00:00Z" }] };
    b.items = b.items.map((i, k) => (k ? i : { ...i, notes: item.id }));
    const f = readTripFile(writeTripFile(b, { entries: [], photos: [], shareToken: null }, { [`${old}/at-a.png`]: "data:image/png;base64,AAAA" }, me, "2026-12-31T00:00:00Z"), me)!;
    let n = 0;
    const out = withNewIds(f, () => `new-${++n}`);
    expect(out.bundle.items[0]).toMatchObject({ notes: item.id, name: item.name });
    expect(out.bundle.members.map((m) => m.userId)).toEqual(f.bundle.members.map((m) => m.userId));
    expect(out.bundle.items.every((i) => i.id.startsWith("new-"))).toBe(true);
    expect(Object.keys(out.files)).toEqual([out.bundle.attachments[0].path]);
    // everything still points at something that's there
    expect(readTripFile(JSON.stringify({ ...f, ...out }), me)).not.toBeNull();
  }
});
