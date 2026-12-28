import { expect } from "@playwright/test";
import { SEOUL, signIn, test } from "./helpers";

test.describe("Halfway through a trip", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-29T10:00:00+09:00"));
    await signIn(page, "You", SEOUL);
  });

  test("every section fits in the bar on a laptop; undo and redo come with the first change", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const bar = page.getByRole("tablist").first();
    await expect.poll(() => bar.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await expect(undo).toHaveCount(0);
    await page.getByRole("button", { name: "+15 min" }).click();
    await undo.first().click();
    await expect(page.getByRole("button", { name: "Redo" })).toBeEnabled();
  });

  test("Conditions starts at today, with the earlier days folded away", async ({ page }) => {
    await page.getByRole("tab", { name: "Conditions" }).click();
    const days = page.locator("[data-conditions-day]");
    await expect(days.filter({ visible: true }).first()).toHaveAttribute("data-conditions-day", "4");
    await page.getByText("3 earlier days").click();
    await expect(page.locator('[data-conditions-day="1"]')).toBeVisible();
  });

  test("the budget says what's left for each day, and shows every day without scrolling", async ({ page }) => {
    await page.getByRole("tab", { name: "Overview" }).click();
    await page.getByLabel(/^Budget/).fill("1500000");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("tab", { name: "Budget" }).click();
    await expect(page.locator("[data-per-day]")).toHaveText(/^₩[\d,]+ a day for the 14 days left$/);
    await page.setViewportSize({ width: 390, height: 844 });
    const chart = page.locator("[data-day-bar]").first().locator("xpath=../..");
    await expect(page.locator("[data-day-bar]")).toHaveCount(17);
    expect(await chart.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    await page.getByRole("tab", { name: "Today" }).click();
    await expect(page.locator("[data-today-spent] [data-per-day]")).toHaveText(/^₩[\d,]+ left a day$/);
  });
});
