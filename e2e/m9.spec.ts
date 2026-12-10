import { expect, test, type Page } from "@playwright/test";
import { SAMPLE_FLIGHT } from "../src/providers/email/samples";
import { SEOUL, signIn } from "./helpers";

const day = (page: Page, n: number) => page.locator("section[id^=day-]").nth(n - 1);
const SAT_9_JAN = 15;

test.describe("M9 email import and assistant", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("pasting the MU-580 confirmation adds a needs-review flight on 11 Jan; confirming clears the flag", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    await page.getByRole("tab", { name: "Trip Log" }).click();
    await page.getByRole("button", { name: "Import from email" }).click();
    const dialog = page.locator("[data-email-import]");
    await expect(dialog.locator("[data-inbound-address]")).toHaveText(/^trips\+[0-9a-f]{12}@/);
    await dialog.getByLabel("Email text").fill(SAMPLE_FLIGHT.text);
    await dialog.getByRole("button", { name: "Read email" }).click();
    const found = dialog.locator("[data-found=flight]");
    await expect(found).toContainText("MU-580 Seoul to Kunming");
    await expect(found).toContainText("Dates fit this trip.");
    await expect(found).toContainText("already in the Trip Log");
    await found.getByRole("button", { name: "Add for review" }).click();
    await expect(found.getByRole("button", { name: "Added for review" })).toBeDisabled();
    await page.keyboard.press("Escape");

    const card = page.locator("[data-booking]", { hasText: "MU-580 Seoul to Kunming" });
    await expect(card).toContainText("Needs review");
    await expect(card).toContainText("11 Jan");
    await expect(card).toContainText("Ref. K7Q2PX");
    await card.getByRole("button", { name: "Confirm MU-580 Seoul to Kunming" }).click();
    await expect(card).not.toContainText("Needs review");
  });

  test("'Fill Sat 9 Jan around existing stops' shows a diff; rejecting leaves the trip unchanged", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    const stops = day(page, SAT_9_JAN).locator("[data-item]");
    await expect(stops.first()).toBeVisible(); // count() doesn't wait for the day to render
    const before = await stops.count();
    expect(before).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Assistant" }).click();
    const panel = page.locator("[data-assistant]");
    await panel.getByLabel("Message the assistant").fill("Fill Sat 9 Jan around existing stops");
    await panel.getByLabel("Message the assistant").press("Enter");
    const proposal = panel.locator('[data-proposal="open"]');
    await expect(proposal.locator('[data-change="add"]')).toContainText("20:35");
    await expect(proposal.locator('[data-change="add"]')).toContainText("Seochon Village");
    await expect(proposal.locator('[data-change="same"]').first()).toBeVisible();
    await expect(panel.locator("[data-token-meter]")).toContainText("1 calls");
    await proposal.getByRole("button", { name: "Reject" }).click();
    await expect(panel.locator('[data-proposal="rejected"]')).toContainText("The trip is unchanged.");
    await page.keyboard.press("Escape");
    await expect(stops).toHaveCount(before);
    await expect(day(page, SAT_9_JAN)).not.toContainText("Seochon Village");
  });

  test("the assistant proposes a Plan B for a day; accepting adds it", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    await expect(day(page, SAT_9_JAN).getByRole("tab", { name: /Plan B/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Assistant" }).click();
    const panel = page.locator("[data-assistant]");
    await panel.getByLabel("Message the assistant").fill("Propose a Plan B for Sat 9 Jan");
    await panel.getByRole("button", { name: "Send" }).click();
    const proposal = panel.locator('[data-proposal="open"]');
    await expect(proposal.locator('[data-diff-plan="B"]')).toHaveText("New Plan B: Indoor backup");
    await expect(proposal.locator('[data-change="add"]')).toHaveCount(3);
    await proposal.getByRole("button", { name: "Accept" }).click();
    await expect(panel.locator('[data-proposal="accepted"]')).toBeVisible();
    await page.keyboard.press("Escape");
    const tab = day(page, SAT_9_JAN).getByRole("tab", { name: /Plan B/ });
    await expect(tab).toBeVisible();
    await tab.click();
    await expect(day(page, SAT_9_JAN).locator(".num").filter({ hasText: /^B3$/ }).first()).toBeVisible();
  });

  test("the assistant is rate limited; the email webhook refuses until it is set up", async ({ request }) => {
    const who = `e2e-${Date.now()}`;
    const body = { context: { trip: { title: "t", destination: "", timezone: "UTC", start: null, end: null }, days: [] }, messages: [{ role: "user", text: "hi" }] };
    const codes: number[] = [];
    for (let i = 0; i < 11; i++) codes.push((await request.post("/api/ai", { data: body, headers: { "x-a2b-client": who } })).status());
    expect(codes.slice(0, 10).every((c) => c === 200)).toBe(true);
    expect(codes[10]).toBe(429);
    expect((await request.post("/api/ai", { data: { messages: [] }, headers: { "x-a2b-client": `${who}-2` } })).status()).toBe(400);
    const hook = await request.post("/api/inbound-email", { data: { to: "trips+abc123def456@in.a2b.localhost", text: "x" } });
    expect(hook.status()).toBe(503);
  });
});
