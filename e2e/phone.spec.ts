import { expect, test } from "@playwright/test";

test("phone shows one pane at a time with a Plan/Map toggle", async ({ page }) => {
  await page.goto("/trips/5b38e009-0b96-47a3-98b2-7a05a96006e7");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("[data-pane=map]")).toBeHidden();
  await page.getByRole("button", { name: "Map" }).click();
  await expect(page.locator("[data-pane=map]")).toBeVisible();
  await expect(page.locator("[data-pane=plan]")).toBeHidden();
  await page.getByRole("button", { name: "Plan" }).click();
  await expect(page.locator("[data-pane=plan]")).toBeVisible();
});
