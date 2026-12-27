import { beforeEach, describe, expect, it } from "vitest";
import { JAPAN_TRIP_ID, SEOUL_TRIP_ID } from "@/seed";
import { bySortKey } from "@/lib/order";
import { fixtureBackend } from ".";
import { setFixtureState } from "./store";

const { auth, repo } = fixtureBackend;
const as = (email: string) => auth.signInWithPassword(email, "");

beforeEach(() => setFixtureState(null));

describe("fixture guides", () => {
  it("the owner publishes, anyone reads, republishing keeps the link, unpublishing removes it", async () => {
    await as("you@a2b.test");
    const slug = await repo.publishGuide(SEOUL_TRIP_ID, "Seventeen winter days");
    expect(slug).toMatch(/^winter-school-hanyang-university-[0-9a-f]{6}$/);
    expect(await repo.publishGuide(SEOUL_TRIP_ID, "Updated")).toBe(slug);
    expect(await repo.guideForTrip(SEOUL_TRIP_ID)).toMatchObject({ slug, summary: "Updated", dayCount: 17 });
    await auth.signOut();
    const g = (await repo.getGuide(slug))!;
    expect(JSON.stringify(g)).not.toMatch(/"(cost|urls|bookingStatus|reservationId|confirmationNo|members|authorId)"/);
    expect((await repo.listGuides()).map((x) => x.slug)).toEqual([slug, "seoul-in-two-winter-days"]);
    await as("you@a2b.test");
    await repo.unpublishGuide(SEOUL_TRIP_ID);
    expect(await repo.getGuide(slug)).toBeNull();
  });

  it("editors cannot publish", async () => {
    await as("ken@a2b.test");
    await expect(repo.publishGuide(JAPAN_TRIP_ID, "")).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("fixture journal", () => {
  it("members read, editors write, the owner shares; the public link shows only journal days", async () => {
    await as("maya@a2b.test");
    const t = (await repo.getTrip(JAPAN_TRIP_ID))!;
    const d1 = bySortKey(t.days)[0];
    await repo.saveJournalEntry(JAPAN_TRIP_ID, d1.id, "Arrived.");
    const photo = await repo.addJournalPhoto(JAPAN_TRIP_ID, d1.id, null, new Blob(["x"], { type: "image/jpeg" }), { width: 1600, height: 1200 });
    expect(photo.path).toBe(`${JAPAN_TRIP_ID}/journal/${photo.id}.jpg`);
    await expect(repo.addJournalPhoto(JAPAN_TRIP_ID, d1.id, null, new Blob(["x"], { type: "application/pdf" }), { width: 1, height: 1 })).rejects.toMatchObject({ code: "invalid" });
    const token = (await repo.setJournalSharing(JAPAN_TRIP_ID, true))!;

    await as("priya@a2b.test"); // viewer
    expect((await repo.getJournal(JAPAN_TRIP_ID)).entries[0].body).toBe("Arrived.");
    await expect(repo.saveJournalEntry(JAPAN_TRIP_ID, d1.id, "x")).rejects.toMatchObject({ code: "forbidden" });
    await as("ken@a2b.test"); // editor
    await expect(repo.setJournalSharing(JAPAN_TRIP_ID, false)).rejects.toMatchObject({ code: "forbidden" });

    await auth.signOut();
    const pj = (await repo.getPublicJournal(token))!;
    expect(pj.days).toHaveLength(1);
    expect(pj.days[0]).toMatchObject({ n: 1, body: "Arrived.", photos: [{ id: photo.id }] });
    expect(pj.days[0].photos[0].url).toMatch(/^data:image\/jpeg/);

    await as("maya@a2b.test");
    await repo.saveJournalEntry(JAPAN_TRIP_ID, d1.id, "  ");
    expect((await repo.getJournal(JAPAN_TRIP_ID)).entries).toEqual([]);
    await repo.setJournalSharing(JAPAN_TRIP_ID, false);
    expect(await repo.getPublicJournal(token)).toBeNull();
  });

  it("editors set a photo's caption and stop; the stop must be on the trip; the public journal names it (M16)", async () => {
    await as("maya@a2b.test");
    const t = (await repo.getTrip(JAPAN_TRIP_ID))!;
    const d1 = bySortKey(t.days)[0];
    const stop = t.items.find((i) => t.plans.some((p) => p.dayId === d1.id && p.id === i.dayPlanId) && i.type === "place")!;
    const other = (await repo.getTrip(SEOUL_TRIP_ID).catch(() => null))?.items[0];
    const photo = await repo.addJournalPhoto(JAPAN_TRIP_ID, d1.id, stop.id, new Blob(["x"], { type: "image/jpeg" }), { width: 10, height: 10 });
    expect(photo.itemId).toBe(stop.id);
    await repo.updateJournalPhoto(JAPAN_TRIP_ID, photo.id, { caption: "First ramen" });
    await expect(repo.updateJournalPhoto(JAPAN_TRIP_ID, photo.id, { caption: "x".repeat(501) })).rejects.toMatchObject({ code: "invalid" });
    await expect(repo.updateJournalPhoto(JAPAN_TRIP_ID, photo.id, { itemId: other?.id ?? "nope" })).rejects.toMatchObject({ code: "not_found" });
    await expect(repo.updateJournalPhoto(JAPAN_TRIP_ID, photo.id, { dayId: "nope" })).rejects.toMatchObject({ code: "not_found" });
    const token = (await repo.setJournalSharing(JAPAN_TRIP_ID, true))!;
    expect((await repo.getPublicJournal(token))!.days[0].photos[0]).toMatchObject({ caption: "First ramen", stop: stop.name });

    await as("priya@a2b.test"); // viewer
    await expect(repo.updateJournalPhoto(JAPAN_TRIP_ID, photo.id, { caption: "no" })).rejects.toMatchObject({ code: "forbidden" });
    await as("maya@a2b.test");
    await repo.updateJournalPhoto(JAPAN_TRIP_ID, photo.id, { itemId: null });
    expect((await repo.getJournal(JAPAN_TRIP_ID)).photos[0]).toMatchObject({ itemId: null, caption: "First ramen" });
  });
});
