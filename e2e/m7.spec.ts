import { expect, test, type Page } from "@playwright/test";
import { JAPAN, SEOUL, signIn } from "./helpers";

const day = (page: Page, n: number) => page.locator("section[id^=day-]").nth(n - 1);
/** the day's stops, in order, by id */
const stopNames = (page: Page, n: number) =>
  day(page, n).locator("li[data-item]").evaluateAll((lis) => lis.map((l) => (l as HTMLElement).dataset.item!));

test.describe("M7: warnings, optimise, undo, checklists, calendar", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("Ulsanbawi (Plan B, Tue 5 Jan) after 12:00 shows an outside-hours warning", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    const tue = day(page, 11);
    await tue.getByRole("tab", { name: /Plan B/ }).click();
    const row = tue.locator("li", { has: page.getByRole("button", { name: "Ulsanbawi", exact: true }) });
    await expect(row.locator('[data-warning="hours"]')).toHaveCount(0);
    await tue.getByRole("button", { name: "Ulsanbawi", exact: true }).click();
    const start = page.getByRole("dialog").getByLabel("Start", { exact: true });
    await start.fill("12:30");
    await start.blur(); // Tab would only move between the time field's hour and minute parts
    await page.keyboard.press("Escape");
    await expect(row.locator('[data-warning="hours"]')).toHaveText("Outside hours: entry closes 12:00");
  });

  test("optimise a day: preview the time saved, apply, then undo from the toast", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    const thu = day(page, 6);
    const before = await stopNames(page, 6);
    await thu.getByRole("button", { name: "Optimise route" }).click();
    const dialog = page.getByRole("dialog", { name: "Optimise Day 6" });
    await expect(dialog.getByRole("status")).toHaveText("This is already the quickest order we found.");
    await dialog.getByLabel("Keep stops with a set time where they are").uncheck();
    await expect(dialog.getByRole("status")).toHaveText(/^Saves \d+ min of travel/);
    await expect(dialog.getByRole("list", { name: "New order" }).getByText("Class, Hanyang University")).toBeVisible();
    await dialog.getByRole("button", { name: "Use this order" }).click();
    await expect.poll(() => stopNames(page, 6)).not.toEqual(before);
    // the class is locked: same position
    const cls = await thu.locator("li[data-item]", { hasText: "Class, Hanyang University" }).getAttribute("data-item");
    expect((await stopNames(page, 6)).indexOf(cls!)).toBe(before.indexOf(cls!));
    await page.locator("[data-sonner-toast]", { hasText: "Optimised the route" }).getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => stopNames(page, 6)).toEqual(before);
    await page.getByRole("button", { name: "Redo" }).click();
    await expect.poll(() => stopNames(page, 6)).not.toEqual(before);
  });

  test("delete a stop, then Ctrl+Z brings it back", async ({ page }) => {
    await signIn(page, "Maya", JAPAN);
    const d1 = day(page, 1);
    await d1.getByRole("button", { name: "Narita Airport Terminal 1", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Remove from trip" }).click();
    await expect(d1.getByRole("button", { name: "Narita Airport Terminal 1", exact: true })).toHaveCount(0);
    await expect(page.locator("[data-sonner-toast]", { hasText: "Deleted Narita Airport Terminal 1" })).toBeVisible();
    await page.locator("body").press("Control+z");
    await expect(d1.getByRole("button", { name: "Narita Airport Terminal 1", exact: true })).toBeVisible();
  });

  test("checklists: add with a price, tick, assign; the viewer can only read", async ({ page }) => {
    await signIn(page, "Maya", JAPAN);
    await page.getByRole("tab", { name: "Checklists" }).click();
    const list = page.getByRole("region", { name: "Packing" });
    await expect(list.locator("[data-progress]")).toHaveText("1 of 5 done");
    await list.getByLabel("Add to Packing").fill("Pocket wifi, 4200 JPY");
    await list.getByLabel("Add to Packing").press("Enter");
    const row = list.locator('[data-check="Pocket wifi"]');
    await expect(row).toContainText("¥4,200");
    await expect(list.locator("[data-left]")).toHaveText("Still to buy: ¥4,200");
    await row.getByRole("button", { name: "Edit Pocket wifi" }).click();
    await list.getByLabel("Who's on it").selectOption({ label: "Priya" });
    await list.getByRole("button", { name: "Save" }).click();
    await expect(row.locator("[data-assignee]")).toHaveText("Priya");
    await row.getByRole("checkbox", { name: "Pocket wifi" }).check();
    await expect(list.locator("[data-progress]")).toHaveText("2 of 6 done");
    await expect(list.locator("[data-left]")).toHaveCount(0);

    await page.getByRole("button", { name: "Account menu" }).first().click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await signIn(page, "Priya", JAPAN);
    await page.getByRole("tab", { name: "Checklists" }).click();
    await expect(page.getByRole("checkbox", { name: "Passports" })).toBeDisabled();
    await expect(page.getByLabel("Add to Packing")).toHaveCount(0);
  });

  test("calendar: the keyboard moves a stop 15 min and lengthens it; the list follows", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    await page.getByRole("radio", { name: "Calendar" }).click();
    const block = page.locator('section[aria-label^="Day 3,"] [data-cal-item="Cafe Onion Seongsu"]');
    await expect(block).toHaveAttribute("aria-label", "Cafe Onion Seongsu, 08:30 to 09:30");
    await block.focus();
    await page.keyboard.press("ArrowDown");
    await expect(block).toHaveAttribute("aria-label", "Cafe Onion Seongsu, 08:45 to 09:45");
    await block.focus();
    await page.keyboard.press("Shift+ArrowDown");
    await expect(block).toHaveAttribute("aria-label", "Cafe Onion Seongsu, 08:45 to 10:00");
    await page.getByRole("radio", { name: "List" }).click();
    await expect(day(page, 3).locator("li", { hasText: "Cafe Onion Seongsu" }).first()).toContainText("08:45");
  });
});
