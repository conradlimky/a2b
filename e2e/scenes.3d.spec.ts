/** The 3D scenes on a real graphics chip: they load, answer to clicks, and don't report errors. */
import { expect } from "@playwright/test";
import { SEOUL, signIn, test } from "./helpers";

test("belt to case to section, clicking the things themselves", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await signIn(page, "You", "/");
  await expect(page.locator("[data-belt=ready]")).toBeAttached();
  await page.getByRole("link", { name: /Winter School/ }).click();
  await expect(page.locator("[data-case=open]")).toBeVisible();
  // the wallet lies just above its label
  const label = (await page.getByRole("button", { name: "Budget" }).boundingBox())!;
  await page.mouse.click(label.x + label.width / 2, label.y - 14);
  await expect(page.getByRole("tab", { name: "Budget", exact: true })).toHaveAttribute("aria-selected", "true");
  expect(errors).toEqual([]);
});

test("the mini city shares hover, days and the street map with the plan", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page, "You", SEOUL);
  await expect(page.locator("[data-city=ready]")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("[data-map-pin]").first()).toBeAttached();
  // pointing at a row names its building
  await page.locator("li[data-item]", { hasText: "Lamb Skewer Street" }).first().hover();
  await expect(page.locator("[data-city-tip]")).toContainText("Lamb Skewer Street");
  // hiding a day takes its pins away
  const day1 = page.locator("[data-map-pin]").filter({ hasText: "Lamb Skewer Street" });
  await expect(day1).toHaveCount(1);
  await page.getByRole("group", { name: "Map legend" }).getByRole("button", { name: "Day 1", exact: true }).click();
  await expect(day1).toHaveCount(0);
  await page.getByRole("button", { name: "Street map" }).click();
  await expect(page.locator(".maplibregl-canvas")).toBeVisible();
  await page.getByRole("button", { name: "City", exact: true }).click();
  await expect(page.locator("[data-city=ready]")).toBeVisible();
  expect(errors).toEqual([]);
});
