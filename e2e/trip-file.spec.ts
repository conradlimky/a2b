import { expect } from "@playwright/test";
import { SEOUL, signIn, test } from "./helpers";

test("a trip saved to a file opens on another device, and asks before replacing", async ({ page, browser }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Shopping", exact: true }).click();
  await page.getByLabel("Add something to buy").fill("Hand cream");
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-buy="Hand cream"]')).toBeVisible();
  await page.getByRole("tab", { name: "Overview", exact: true }).click();
  const down = page.waitForEvent("download");
  await page.getByRole("button", { name: "Trip file" }).click();
  const path = (await (await down).path())!;
  const file = { name: "trip.a2b.json", mimeType: "application/json", buffer: (await import("node:fs")).readFileSync(path) };

  const other = await browser.newContext({ serviceWorkers: "block" });
  const phone = await other.newPage();
  await phone.clock.setFixedTime(new Date("2026-12-10T12:00:00+09:00"));
  await signIn(phone, "You", "/");
  await phone.locator("[data-trip-file]").setInputFiles({ ...file, buffer: Buffer.from("{}") });
  await expect(phone.getByText("That isn't a trip file, or it's damaged.")).toBeVisible();
  // the demo trip is already here: ask first
  await phone.locator("[data-trip-file]").setInputFiles(file);
  const dialog = phone.getByRole("alertdialog", { name: /Replace “Winter by the Han/ });
  await expect(dialog).toContainText("The file was saved on Thu 10 Dec");
  await dialog.getByRole("button", { name: "Replace" }).click();
  await phone.waitForURL(`**${SEOUL}`);
  await phone.getByRole("tab", { name: "Shopping", exact: true }).click();
  await expect(phone.locator('[data-buy="Hand cream"]')).toBeVisible();

  // Maya isn't on that trip: it's added, and it's Maya's here
  const third = await (await browser.newContext({ serviceWorkers: "block" })).newPage();
  await signIn(third, "Maya", "/");
  await third.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("a2b.fixture.v6")!);
    s.trips = s.trips.filter((t: { trip: { title: string } }) => !t.trip.title.startsWith("Winter by the Han"));
    localStorage.setItem("a2b.fixture.v6", JSON.stringify(s));
  });
  await third.locator("[data-trip-file]").setInputFiles(file);
  await third.waitForURL(`**${SEOUL}`);
  await expect(third.getByRole("heading", { level: 1 })).toContainText("Winter by the Han");
  await other.close();
  await third.context().close();
});
