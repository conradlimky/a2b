import { expect, test } from "@playwright/test";
import { SEOUL, signIn } from "./helpers";

test("Conditions: extremes, typical weather, sun times, holidays and crowd events per day", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Conditions" }).click();
  await expect(page.locator('[data-tile="coldest"]')).toContainText("−5°");
  await expect(page.locator("[data-sources]")).toContainText("KMA 1991–2020 normals");
  const day1 = page.locator('[data-conditions-day="1"]');
  await expect(day1.locator("[data-temp]")).toHaveAttribute("data-temp", "-3,4");
  await expect(day1.locator("[data-sun]")).toContainText(/Sunrise 07:4\d, sunset 17:2\d/);
  await expect(page.locator('[data-conditions-day="6"] [data-event]')).toContainText("Bosingak bell-ringing");
  await expect(page.locator('[data-conditions-day="7"] [data-holiday]')).toContainText("New Year’s Day");
});
