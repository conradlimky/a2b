import { beforeEach, describe, expect, it } from "vitest";
import { CITIES } from "@/lib/cities";
import { JAPAN_TRIP_ID, SEOUL_TRIP_ID } from "@/seed";
import { RepoError } from "../types";
import { fixtureBackend } from ".";
import { setFixtureState } from "./store";

const { auth, repo } = fixtureBackend;
const busan = CITIES.find((c) => c.id === "busan")!;
const newTrip = {
  destinations: [busan],
  startDate: null,
  endDate: null,
  numDays: 4,
  homeCurrency: "SGD",
  owner: { userId: "", displayName: "" },
  invites: [],
};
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

describe("fixture auth", () => {
  it("starts signed out and refuses reads", async () => {
    expect(await auth.getUser()).toBeNull();
    expect(await code(repo.listTrips())).toBe("signed_out");
  });
  it("signs in demo users and creates local accounts", async () => {
    await as("ken@a2b.test");
    expect((await auth.getUser())?.name).toBe("Ken");
    // an import address of their own; no bearer token in demo mode
    expect((await repo.getProfile())?.inboundToken).toMatch(/^[0-9a-f]{12}$/);
    expect(await auth.accessToken()).toBeNull();
    await auth.signUp("new@example.com", "", "Nia");
    expect((await repo.getProfile())?.name).toBe("Nia");
    expect(await code(auth.signInWithPassword("nobody@example.com", ""))).toBe(
      "invalid",
    );
  });
});

describe("several items at once", () => {
  it("adds them all or none, for editors only", async () => {
    await as("you@a2b.test");
    const before = (await repo.getTrip(SEOUL_TRIP_ID))!;
    const like = { ...before.items[0], reservationId: null, reservationRole: null };
    const fresh = (id: string, over: Partial<typeof like> = {}) => ({ ...like, id, name: id, ...over });
    await repo.addItems([fresh("new-1"), fresh("new-2")]);
    await repo.addItems([]);
    expect((await repo.getTrip(SEOUL_TRIP_ID))!.items.map((i) => i.id)).toEqual([...before.items.map((i) => i.id), "new-1", "new-2"]);
    // one bad item (a day of another trip, an id already used, twice the same) stops the lot
    expect(await code(repo.addItems([fresh("new-3"), fresh("new-4", { dayPlanId: "nowhere" })]))).toBe("invalid");
    expect(await code(repo.addItems([fresh("new-3"), fresh("new-1")]))).toBe("invalid");
    expect(await code(repo.addItems([fresh("new-3"), fresh("new-3")]))).toBe("invalid");
    expect(await code(repo.addItems([fresh("new-3"), fresh("new-4", { tripId: JAPAN_TRIP_ID })]))).toBe("invalid");
    expect((await repo.getTrip(SEOUL_TRIP_ID))!.items).toHaveLength(before.items.length + 2);
    await as("ken@a2b.test");
    expect(await code(repo.addItems([fresh("new-5")]))).not.toBe("ok");
  });
});

describe("fixture membership rules (mirror RLS)", () => {
  it("each user sees only their trips", async () => {
    await as("you@a2b.test");
    expect((await repo.listTrips()).map((t) => t.id)).toEqual([SEOUL_TRIP_ID]);
    await as("ken@a2b.test");
    expect((await repo.listTrips()).map((t) => t.id)).toEqual([JAPAN_TRIP_ID]);
    expect(await repo.getTrip(SEOUL_TRIP_ID)).toBeNull();
  });

  it("a second user can't see the first user's new trip", async () => {
    await as("you@a2b.test");
    const id = await repo.createTrip(newTrip);
    expect((await repo.getTrip(id))?.days).toHaveLength(4);
    await as("ken@a2b.test");
    expect(await repo.getTrip(id)).toBeNull();
    expect(await code(repo.updateTrip(id, { title: "mine now" }))).toBe(
      "not_found",
    );
  });

  it("viewers read, editors edit, owners delete and invite", async () => {
    await as("priya@a2b.test"); // viewer
    expect(await code(repo.updateTrip(JAPAN_TRIP_ID, { title: "x" }))).toBe(
      "forbidden",
    );
    await as("ken@a2b.test"); // editor
    expect(
      await code(repo.updateTrip(JAPAN_TRIP_ID, { title: "Japan!" })),
    ).toBe("ok");
    expect(await code(repo.deleteTrip(JAPAN_TRIP_ID))).toBe("forbidden");
    expect(
      await code(repo.inviteMember(JAPAN_TRIP_ID, "a@b.c", "viewer")),
    ).toBe("forbidden");
    await as("maya@a2b.test"); // owner
    expect(
      await code(repo.inviteMember(JAPAN_TRIP_ID, "A@B.c", "viewer")),
    ).toBe("ok");
    expect(
      await code(repo.inviteMember(JAPAN_TRIP_ID, "a@b.c", "editor")),
    ).toBe("invalid");
    expect((await repo.getTrip(JAPAN_TRIP_ID))?.members.at(-1)).toMatchObject({
      inviteEmail: "a@b.c",
      status: "pending",
    });
    expect(await code(repo.deleteTrip(JAPAN_TRIP_ID))).toBe("ok");
    expect(await repo.listTrips()).toEqual([]);
  });

  it("renaming yourself updates your name on trips", async () => {
    await as("you@a2b.test");
    await repo.updateProfile({ name: "Conrad", homeCurrency: "KRW" });
    expect((await repo.getTrip(SEOUL_TRIP_ID))?.members[0].displayName).toBe(
      "Conrad",
    );
    expect((await repo.getProfile())?.homeCurrency).toBe("KRW");
  });
});

describe("fixture planner writes", () => {
  it("moves items in a batch, recolours a day, and adds/promotes/deletes plans", async () => {
    await as("ken@a2b.test");
    const b = (await repo.getTrip(JAPAN_TRIP_ID))!;
    const [d0, d1] = b.days;
    const planOf = (dayId: string) => b.plans.find((p) => p.dayId === dayId && p.isPrimary)!;
    const moving = b.items.filter((i) => i.dayPlanId === planOf(d0.id).id).slice(0, 2);
    await repo.updateItems(JAPAN_TRIP_ID, moving.map((i, k) => ({ id: i.id, patch: { dayPlanId: planOf(d1.id).id, sortKey: `Zz${k}` } })));
    await repo.updateDay(JAPAN_TRIP_ID, d1.id, { colour: "#E11D48" });
    expect(await code(repo.updateDay(JAPAN_TRIP_ID, d1.id, { colour: "red" }))).toBe("invalid");
    const planB = { ...planOf(d1.id), id: crypto.randomUUID(), label: "B", isPrimary: false, sortKey: "b9" };
    await repo.addPlan(planB);
    expect(await code(repo.addPlan({ ...planB, id: crypto.randomUUID() }))).toBe("invalid");
    await repo.updatePlan(JAPAN_TRIP_ID, planB.id, { title: "Rainy day" });
    await repo.promotePlan(JAPAN_TRIP_ID, planB.id);
    let after = (await repo.getTrip(JAPAN_TRIP_ID))!;
    expect(after.items.filter((i) => moving.some((m) => m.id === i.id)).every((i) => i.dayPlanId === planOf(d1.id).id)).toBe(true);
    expect(after.days.find((d) => d.id === d1.id)!.colour).toBe("#E11D48");
    const promoted = after.plans.find((p) => p.id === planB.id)!;
    expect(promoted).toMatchObject({ label: "A", isPrimary: true, title: "Rainy day" });
    expect(await code(repo.deletePlan(JAPAN_TRIP_ID, planB.id))).toBe("invalid");
    await repo.deletePlan(JAPAN_TRIP_ID, planOf(d1.id).id);
    after = (await repo.getTrip(JAPAN_TRIP_ID))!;
    expect(after.plans.filter((p) => p.dayId === d1.id).map((p) => p.id)).toEqual([planB.id]);
    expect(after.items.some((i) => moving.some((m) => m.id === i.id))).toBe(false);
  });
  it("viewers can't move, recolour or add plans", async () => {
    await as("priya@a2b.test");
    const b = (await repo.getTrip(JAPAN_TRIP_ID))!;
    const it = b.items[0];
    expect(await code(repo.updateItems(JAPAN_TRIP_ID, [{ id: it.id, patch: { sortKey: "a5" } }]))).toBe("forbidden");
    expect(await code(repo.updateDay(JAPAN_TRIP_ID, b.days[0].id, { colour: "#E11D48" }))).toBe("forbidden");
    expect(await code(repo.promotePlan(JAPAN_TRIP_ID, b.plans[0].id))).toBe("forbidden");
  });
});

describe("fixture Trip Log", () => {
  it("saves a booking with its itinerary entries, attaches a file, and deletes both", async () => {
    const { syncBookingItems } = await import("@/domain/reservations");
    await as("ken@a2b.test");
    const b = (await repo.getTrip(JAPAN_TRIP_ID))!;
    const r = {
      ...b.reservations[0], id: crypto.randomUUID(), type: "restaurant" as const, title: "Sushi Dai",
      startAt: "2027-04-04T19:00", startTz: "Asia/Tokyo", endAt: null, endTz: null, details: {},
    };
    await repo.saveReservation(r, syncBookingItems(b, r, () => crypto.randomUUID()));
    let after = (await repo.getTrip(JAPAN_TRIP_ID))!;
    expect(after.items.filter((i) => i.reservationId === r.id)).toHaveLength(1);
    const pdf = new File([new Uint8Array([37, 80, 68, 70])], "ticket.pdf", { type: "application/pdf" });
    const a = await repo.addAttachment(JAPAN_TRIP_ID, { reservationId: r.id }, pdf);
    expect(a.path.startsWith(`${JAPAN_TRIP_ID}/`)).toBe(true);
    expect(await repo.attachmentUrl(a)).toMatch(/^data:application\/pdf;base64,JVBERg==/);
    expect(await code(repo.addAttachment(JAPAN_TRIP_ID, {}, new File(["x"], "a.exe", { type: "application/x-msdownload" })))).toBe("invalid");
    await repo.renameAttachment(JAPAN_TRIP_ID, a.id, "Dinner.pdf");
    const renamed = (await repo.getTrip(JAPAN_TRIP_ID))!.attachments[0];
    expect(renamed.name).toBe("Dinner.pdf");
    expect(await repo.attachmentUrl(renamed)).toMatch(/^data:application\/pdf/);
    await repo.deleteReservation(JAPAN_TRIP_ID, r.id);
    after = (await repo.getTrip(JAPAN_TRIP_ID))!;
    expect(after.reservations.some((x) => x.id === r.id)).toBe(false);
    expect(after.items.some((i) => i.reservationId === r.id)).toBe(false);
    expect(after.attachments).toEqual([]);
    expect(await code(repo.attachmentUrl(a))).toBe("not_found");
  });
  it("viewers can't add bookings or files", async () => {
    await as("priya@a2b.test");
    const b = (await repo.getTrip(JAPAN_TRIP_ID))!;
    expect(await code(repo.saveReservation(b.reservations[0], { add: [], update: [], remove: [] }))).toBe("forbidden");
    expect(await code(repo.addAttachment(JAPAN_TRIP_ID, {}, new File(["x"], "a.txt", { type: "text/plain" })))).toBe("forbidden");
    expect(await code(repo.renameAttachment(JAPAN_TRIP_ID, "any", "b.txt"))).toBe("forbidden");
  });
});
