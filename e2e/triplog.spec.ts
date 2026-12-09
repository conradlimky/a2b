import { expect, test, type Page } from "@playwright/test";
import { JAPAN, SEOUL, signIn } from "./helpers";

const day = (page: Page, n: number) => page.locator("section[id^=day-]").nth(n - 1);
const tripLog = (page: Page) => page.getByRole("tab", { name: "Trip Log" }).click();

test.describe("Trip Log", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("JULI302 covers every night 26 Dec – 10 Jan and checks out on 11 Jan; Konjiam ×2 and Everland are to book", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    for (let n = 1; n <= 16; n++)
      await expect(day(page, n).locator("[data-stays]")).toContainText(`JULI302, Jayang-dong${n === 1 ? "Check-in 21:00 · " : ""}Night ${n} of 16`);
    const last = day(page, 17).locator("[data-stays]");
    await expect(last).toContainText("Check-out 07:45");
    await expect(last).not.toContainText("Night");

    await tripLog(page);
    const todo = page.getByRole("list", { name: "To book" });
    await expect(todo.getByText("Konjiam Resort, 6 h")).toHaveCount(2);
    await expect(todo.getByText("Everland", { exact: true })).toBeVisible();
    const stay = page.locator("[data-booking]", { hasText: "JULI302" });
    await expect(stay).toContainText("Check-in Sat 26 Dec 21:00 → Check-out Mon 11 Jan 07:45");
    await expect(stay).toContainText("16 nights");

    // book Everland from the list: it leaves the list, shows as booked on day 16 and in Bookings
    await page.getByRole("button", { name: "Add booking details for Everland" }).click();
    const form = page.getByRole("dialog", { name: "New booking" });
    await form.getByLabel("Start time", { exact: true }).fill("10:00");
    await form.getByRole("button", { name: "Save booking" }).click();
    await expect(todo.getByText("Everland", { exact: true })).toHaveCount(0);
    await expect(page.locator("[data-booking]", { hasText: "Everland" })).toContainText("Sun 10 Jan 10:00");
    await page.getByRole("tab", { name: "Itinerary" }).click();
    await expect(day(page, 16).getByText("✓ Booked")).toBeVisible();
  });

  test("the Japan flight shows both local times across zones", async ({ page }) => {
    await signIn(page, "Maya", JAPAN);
    await tripLog(page);
    const sq = page.locator("[data-booking]", { hasText: "SQ 638" });
    await expect(sq.locator("[data-span]")).toHaveText("Departs 23:40 SIN → arrives 07:15 NRT +1");
    await expect(sq).toContainText("6 h 35 min");
    await expect(sq).toContainText("Times are local: Singapore → Tokyo");
  });

  test("an editor adds a stay: check-in and check-out land on the right days; files attach; delete removes it all", async ({ page }) => {
    await signIn(page, "Ken", JAPAN);
    await tripLog(page);
    await page.getByRole("button", { name: "Add booking", exact: true }).click();
    const form = page.getByRole("dialog", { name: "New booking" });
    await form.getByLabel("Type").selectOption("lodging");
    await form.getByLabel("Name").fill("Hakone Ryokan");
    await form.getByLabel("Check-in date").fill("2027-04-04");
    await form.getByLabel("Check-in time", { exact: true }).fill("16:00");
    await form.getByLabel("Check-out date").fill("2027-04-06");
    await form.getByLabel("Check-out time", { exact: true }).fill("10:00");
    await form.getByLabel("Check-out time zone").fill("Mars/Olympus");
    await form.getByRole("button", { name: "Save booking" }).click();
    await expect(form.getByRole("alert")).toContainText("isn't a time zone");
    await form.getByLabel("Check-out time zone").fill("Asia/Tokyo");
    await form.getByRole("button", { name: "Save booking" }).click();
    await expect(form).toBeHidden();

    const card = page.locator("[data-booking]", { hasText: "Hakone Ryokan" });
    await expect(card).toContainText("Check-in Sun 4 Apr 16:00 → Check-out Tue 6 Apr 10:00");
    await expect(card).toContainText("2 nights");

    // a file: attach, see it, remove it
    await card.locator("input[data-attach]").setInputFiles({ name: "ryokan.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });
    await expect(card.getByRole("button", { name: "Open ryokan.pdf" })).toBeVisible();
    await card.locator("input[data-attach]").setInputFiles({ name: "virus.exe", mimeType: "application/x-msdownload", buffer: Buffer.from("MZ") });
    await expect(page.getByText("Only PDFs, images and text files can be attached.")).toBeVisible();
    await card.getByRole("button", { name: "Remove ryokan.pdf" }).click();
    await expect(card.getByRole("button", { name: "Open ryokan.pdf" })).toHaveCount(0);

    await page.getByRole("tab", { name: "Itinerary" }).click();
    const inRow = day(page, 2).locator("li[data-item]").filter({ hasText: "Hakone Ryokan" });
    await expect(inRow).toContainText("Check-in");
    await expect(inRow).toContainText("16:00");
    await expect(day(page, 4).locator("li[data-item]").filter({ hasText: "Hakone Ryokan" })).toContainText("Check-out");
    await expect(day(page, 3).locator("[data-stays]")).toContainText("Hakone RyokanNight 2 of 2");

    await tripLog(page);
    await card.getByRole("button", { name: "Delete Hakone Ryokan" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(card).toHaveCount(0);
    await page.getByRole("tab", { name: "Itinerary" }).click();
    await expect(page.getByText("Hakone Ryokan")).toHaveCount(0);
  });

  test("a viewer sees bookings but can't change them", async ({ page }) => {
    await signIn(page, "Priya", JAPAN);
    await tripLog(page);
    await expect(page.locator("[data-booking]").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Add booking", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Edit / })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Attach a file/ })).toHaveCount(0);
  });
});
