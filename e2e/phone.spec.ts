import { expect, test } from "@playwright/test";
import { SEOUL, signIn } from "./helpers";

test("phone shows one pane at a time with a Plan/Map toggle", async ({
  page,
}) => {
  await signIn(page, "You", SEOUL);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("[data-pane=map]")).toBeHidden();
  await page.getByRole("button", { name: "Map", exact: true }).click();
  await expect(page.locator("[data-pane=map]")).toBeVisible();
  await expect(page.locator("[data-pane=plan]")).toBeHidden();
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await expect(page.locator("[data-pane=plan]")).toBeVisible();
});
