import { expect } from "@playwright/test";
import { SEOUL, signIn, test } from "./helpers";

for (const [width, height] of [[1200, 700], [390, 760]] as const)
  test(`a long page doesn't squeeze its header (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await signIn(page, "Maya", "/settings");
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeInViewport({ ratio: 1 });
  });

test("Settings: miles, a 12-hour clock and walking as the usual way reach the planner", async ({ page }) => {
  await signIn(page, "You", "/settings");
  await page.getByRole("radio", { name: "Miles" }).click();
  await page.getByRole("radio", { name: "12-hour" }).click();
  await page.getByLabel("Usual way of getting around").selectOption("walk");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved")).toBeVisible();
  await page.goto(SEOUL);
  const d3 = page.locator("section[id^=day-]").nth(2);
  await expect(d3.locator("li", { hasText: "Cafe Onion Seongsu" }).first()).toContainText(/8:30\sam–9:30\sam/);
  await expect(d3.locator("[data-leg-figures]").first()).toContainText(/\d mi$/);
  // the clock fields still take and keep 24-hour times
  await page.getByRole("radio", { name: "Calendar" }).click();
  await expect(page.locator('[data-cal-item="Cafe Onion Seongsu"]').first()).toHaveAttribute("aria-label", /8:30\sam to 9:30\sam/);
});
