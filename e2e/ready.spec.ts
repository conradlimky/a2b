import { expect } from "@playwright/test";
import { JAPAN, SEOUL, signIn, test } from "./helpers";

test.describe("Ready check and packing ideas (M14)", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-10T12:00:00+09:00"));
  });

  test("Overview lists what's open and links to where it's fixed", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    await page.getByRole("tab", { name: "Overview", exact: true }).click();
    const ready = page.locator("[data-ready]");
    await expect(ready.locator("[data-ready-summary]")).toHaveText("3 things to sort before you go.");
    await expect(ready.locator('[data-ready-kind="toBook"]')).toContainText("Everland");
    await expect(ready.locator('[data-ready-kind="tickets"]')).toContainText("MU-580");
    await ready.getByRole("button", { name: /^Open Trip Log\W+3 places still to book$/ }).click();
    await expect(page.getByRole("tab", { name: "Trip Log", exact: true })).toHaveAttribute("aria-selected", "true");
  });

  test("packing ideas come from the trip, skip what's listed, and add in one go", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    await page.getByRole("tab", { name: "Checklists", exact: true }).click();
    const ideas = page.locator("[data-packing-ideas]");
    await expect(ideas.getByText("Passport", { exact: true })).toBeVisible();
    await expect(ideas.getByText("2 flights or ferries booked")).toBeVisible();
    await expect(ideas.getByText("Thermal base layers")).toHaveCount(0); // "Inner thermal wear" is listed
    await ideas.getByRole("checkbox", { name: /Laundry bag/ }).uncheck();
    await ideas.getByRole("button", { name: "Add 1 to Packing" }).click();
    await expect(page.getByText("Added 1 item to Packing.")).toBeVisible();
    await expect(page.locator('input[value="Passport"], li:has-text("Passport")').first()).toBeVisible();
    await expect(ideas.getByText("Passport", { exact: true })).toHaveCount(0);
    await expect(ideas.getByText("Laundry bag and detergent sheets")).toBeVisible();

    // they're things to pack, not to buy
    await page.getByRole("tab", { name: "Packing", exact: true }).click();
    await expect(page.locator('[data-pack="Passport"]')).toBeVisible();

    await page.getByRole("tab", { name: "Overview", exact: true }).click();
    await expect(page.locator('[data-ready-kind="checklist"]')).toContainText("21 checklist items not ticked");
  });

  test("a viewer sees the ready check but no packing ideas", async ({ page }) => {
    await signIn(page, "Priya", JAPAN);
    await page.getByRole("tab", { name: "Overview", exact: true }).click();
    await expect(page.locator("[data-ready-summary]")).toBeVisible();
    await page.getByRole("tab", { name: "Checklists", exact: true }).click();
    await expect(page.locator("[data-packing-ideas]")).toHaveCount(0);
  });
});
