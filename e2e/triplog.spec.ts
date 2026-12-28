import { expect, type Page } from "@playwright/test";
import { JAPAN, SEOUL, signIn, test } from "./helpers";

const day = (page: Page, n: number) => page.locator("section[id^=day-]").nth(n - 1);
const tripLog = (page: Page) => page.getByRole("tab", { name: "Trip Log" }).click();

test.describe("Trip Log", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("RIVER27 covers every night 26 Dec – 10 Jan; the log lists Konjiam once (days 8, 9) and Everland, not booked yet; stations and class are left out", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    for (let n = 1; n <= 16; n++)
      await expect(day(page, n).locator("[data-stays]")).toContainText(`RIVER27, Jayang-dong${n === 1 ? "Check-in 21:00 · " : ""}Night ${n} of 16`);
    const last = day(page, 17).locator("[data-stays]");
    await expect(last).toContainText("Check-out 07:45");
    await expect(last).not.toContainText("Night");

    await tripLog(page);
    // order: Flights, Lodging, Places
    const heads = page.getByRole("heading", { level: 2 });
    await expect(heads.nth(0)).toHaveText("Flights");
    await expect(heads.nth(1)).toHaveText("Lodging");
    await expect(heads.nth(2)).toContainText("Places");
    const konjiam = page.locator('[data-log-place="Konjiam Resort, 6 h"]');
    await expect(konjiam).toHaveCount(1);
    await expect(konjiam.locator("[data-visit]")).toHaveCount(2);
    await expect(konjiam.locator("[data-visit]").nth(0)).toContainText("Day 8");
    await expect(konjiam.locator("[data-visit]").nth(1)).toContainText("Day 9");
    await expect(konjiam.locator("[data-booking-state]")).toHaveText("Not booked yet");
    const everland = page.locator('[data-log-place="Everland"]');
    await expect(everland.locator("[data-booking-state]")).toHaveText("Not booked yet");
    // grouped by category by default; RIVER27, stations and class are left out (collapsed)
    await expect(page.locator('[data-log-group="activity"] [data-log-place="Everland"]')).toBeVisible();
    for (const n of ["Check in at RIVER27", "Class, City University", "Bukhansan Ui station (trailhead)"])
      await expect(page.locator(`[data-left-out] [data-log-place="${n}"]`)).toBeHidden();
    await expect(page.locator('[data-log-place*="RIVER27"]:visible')).toHaveCount(0);
    await page.getByText("Left out of the log").click();
    await expect(page.locator('[data-left-out] [data-log-place="Class, City University"]')).toBeVisible();
    const stay = page.locator("[data-booking]", { hasText: "RIVER27" });
    await expect(stay).toContainText("Check-in Sat 26 Dec 21:00 → Check-out Mon 11 Jan 07:45");
    await expect(stay).toContainText("16 nights");

    // book Everland from the log: it shows as booked, on day 16 and under Flights (non-lodging bookings)
    await page.getByRole("button", { name: "Add details for Everland" }).click();
    const form = page.getByRole("dialog", { name: "New booking" });
    await form.getByLabel("Start time", { exact: true }).fill("10:00");
    await form.getByRole("button", { name: "Save booking" }).click();
    await expect(everland.locator("[data-booking-state]")).toHaveText("Booked");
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
    await page.getByRole("button", { name: "Add lodging", exact: true }).click();
    const form = page.getByRole("dialog", { name: "New booking" });
    await expect(form.getByLabel("Type")).toHaveValue("lodging");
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
    await card.getByRole("button", { name: "Rename ryokan.pdf" }).click();
    await page.getByLabel("Name of ryokan.pdf").fill("Voucher");
    await page.keyboard.press("Enter");
    await expect(card.getByRole("button", { name: "Rename Voucher.pdf" })).toBeFocused();
    await card.getByRole("button", { name: "Remove Voucher.pdf" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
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
    // on the days themselves: the "Deleted …" message with its Undo still says the name
    await expect(day(page, 2)).toBeVisible();
    await expect(page.locator("section[id^=day-]").getByText("Hakone Ryokan")).toHaveCount(0);
  });

  test("a viewer sees bookings but can't change them", async ({ page }) => {
    await signIn(page, "Priya", JAPAN);
    await tripLog(page);
    await expect(page.locator("[data-booking]").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Add flight", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Edit / })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Attach file/ })).toHaveCount(0);
  });
});
