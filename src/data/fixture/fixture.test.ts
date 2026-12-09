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
    await auth.signUp("new@example.com", "", "Nia");
    expect((await repo.getProfile())?.name).toBe("Nia");
    expect(await code(auth.signInWithPassword("nobody@example.com", ""))).toBe(
      "invalid",
    );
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
