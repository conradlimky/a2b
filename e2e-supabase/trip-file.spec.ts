import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { buildSeeds } from "../src/seed";
import { writeTripFile } from "../src/domain/trip-file";

/** A trip kept in a browser moves into an online account (D135), against the local Supabase stack. */
const MAIL = "http://127.0.0.1:54324/api/v1";
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const signIn = async (p: Page, email: string, password: string) => {
  await p.goto("/sign-in");
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Password").fill(password);
  await p.locator("form button[type=submit]").click();
  await p.waitForURL((u) => u.pathname === "/");
};

test("a new account opens a trip file, and a second device sees the trip and its changes", async ({ browser }) => {
  test.setTimeout(120_000);
  const email = `file-${Date.now()}@example.com`;
  const phone = await (await browser.newContext()).newPage();
  await phone.goto("/sign-in");
  await phone.getByText("Create account", { exact: true }).first().click();
  await phone.getByLabel("Your name").fill("New Person");
  await phone.getByLabel("Email").fill(email);
  await phone.getByLabel("Password").fill("a long password");
  await phone.locator("form button[type=submit]").click();
  await phone.waitForURL((u) => u.pathname === "/");

  // Japan has three people, bookings, costs and comments; give it a file and a journal as well
  const own = process.env.TRIP_FILE; // a real trip file to try, never one in the repository
  const b = buildSeeds()[1];
  const at = "2026-12-31T00:00:00.000Z";
  const path = `${b.trip.id}/ticket.png`;
  const photo = `${b.trip.id}/journal/p.jpg`;
  const raw = own ? readFileSync(own, "utf8") : writeTripFile(
    { ...b, attachments: [{ id: "at", tripId: b.trip.id, reservationId: b.reservations[0].id, itemId: null, name: "ticket.png", path, mime: "image/png", size: 70, createdAt: at }] },
    { shareToken: null, entries: [{ id: "e", tripId: b.trip.id, dayId: b.days[0].id, body: "Landed.", updatedAt: at }],
      photos: [{ id: "p", tripId: b.trip.id, dayId: b.days[0].id, itemId: null, path: photo, width: 1, height: 1, caption: "First", createdAt: at }] },
    { [path]: PNG, [photo]: PNG.replace("image/png", "image/jpeg") }, b.members.find((m) => m.role === "owner")!.userId!, at);
  const want = JSON.parse(raw).bundle as typeof b;
  await phone.locator("[data-trip-file]").setInputFiles({ name: "trip.a2b.json", mimeType: "application/json", buffer: Buffer.from(raw) });
  await phone.waitForURL(/\/trips\//, { timeout: 60_000 });
  const url = new URL(phone.url()).pathname;
  await expect(phone.getByRole("heading", { level: 1 })).toContainText(want.trip.title, { timeout: 15_000 });

  // everything arrived, read back as this person through the access rules
  const laptop = await (await browser.newContext()).newPage();
  const calls = new Map<string, { length: number }>();
  laptop.on("response", async (r) => {
    const t = /\/rest\/v1\/(\w+)\?.*trip_id=eq/.exec(r.url())?.[1];
    if (t && r.request().method() === "GET" && r.ok()) calls.set(t, await r.json().catch(() => ({ length: -1 })));
  });
  await signIn(laptop, email, "a long password");
  await laptop.goto(url);
  await expect(laptop.getByRole("heading", { level: 1 })).toContainText(want.trip.title, { timeout: 15_000 });
  const me = want.members.find((m) => m.userId === JSON.parse(raw).savedBy)!;
  const count = (t: string) => calls.get(t)?.length ?? -1;
  await expect.poll(() => count("items")).toBe(want.items.length);
  expect({
    members: count("trip_members"), days: count("days"), plans: count("day_plans"), bookings: count("reservations"), files: count("attachments"),
    expenses: count("expenses"), repayments: count("settlements"), lists: count("checklists"), things: count("checklist_items"), comments: count("comments"),
  }).toEqual({
    members: want.members.length, days: want.days.length, plans: want.plans.length, bookings: want.reservations.length, files: want.attachments.length,
    expenses: want.expenses.length, repayments: want.settlements.length, lists: want.checklists.length,
    things: want.checklists.flatMap((c) => c.items).length, comments: want.comments.filter((c) => c.authorId === me.userId).length,
  });

  // a change on one device shows on the other by itself
  await phone.getByRole("tab", { name: "Shopping", exact: true }).click();
  await laptop.getByRole("tab", { name: "Shopping", exact: true }).click();
  await phone.getByLabel("Add something to buy").fill("Sync check");
  await phone.keyboard.press("Enter");
  await expect(laptop.locator('[data-buy="Sync check"]')).toBeVisible({ timeout: 15_000 });
});

test("an emailed sign-in link signs you in; Explore keeps our own guides", async ({ page, request }) => {
  await page.goto("/explore");
  await expect(page.locator("[data-guide-card] h2").filter({ hasText: "Seoul in two winter days" })).toHaveCount(1);
  await page.goto("/sign-in");
  await page.getByText("Email me a link", { exact: false }).first().click();
  await page.getByLabel("Email").fill("priya@a2b.test");
  const since = Date.now();
  await page.locator("form button[type=submit]").click();
  await expect(page.getByRole("status").filter({ hasText: "priya@a2b.test" })).toBeVisible();
  let link = "";
  await expect.poll(async () => {
    const list = await (await request.get(`${MAIL}/search?query=to:priya@a2b.test`)).json();
    const m = list.messages?.find((x: { Created: string }) => Date.parse(x.Created) > since - 5000);
    if (m) link = /href="([^"]+verify[^"]+)"/.exec((await (await request.get(`${MAIL}/message/${m.ID}`)).json()).HTML)?.[1].replaceAll("&amp;", "&") ?? "";
    return link;
  }).not.toBe("");
  await page.goto(link);
  await page.waitForURL((u) => u.pathname === "/", { timeout: 15_000 });
  await expect(page.getByText("5 days in Japan").first()).toBeVisible();
});
