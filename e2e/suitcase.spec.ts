/** The baggage belt and the open suitcase (M22), in their flat form: the test browser has no graphics chip. */
import { expect } from "@playwright/test";
import { SEOUL, signIn, test } from "./helpers";

test("a trip opened from the belt shows its case; each thing opens its section; Back returns to the case", async ({ page }) => {
  await signIn(page, "You", "/");
  await expect(page.getByRole("heading", { name: "Your trips" })).toBeVisible();
  await page.getByRole("link", { name: /Winter by the Han/ }).click();
  await expect(page).toHaveURL(new RegExp(`${SEOUL}$`));
  const things = page.getByRole("navigation", { name: "In this suitcase" }).getByRole("button");
  await expect(things).toHaveText(["Overview", "Itinerary", "Today", "Trip Log", "Budget", "Checklists", "Packing", "Shopping", "Journal", "Conditions"]);

  for (const name of ["Budget", "Conditions"]) {
    await things.filter({ hasText: name }).click();
    await expect(page.getByRole("tab", { name, exact: true })).toHaveAttribute("aria-selected", "true");
    await page.goBack();
    await expect(things.first()).toBeVisible();
  }
  await page.goForward();
  await expect(page.getByRole("tab", { name: "Conditions", exact: true })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Open the suitcase" }).click();
  await expect(things.first()).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Your trips" })).toBeVisible();
});

test("a trip opened by its address goes straight to the plan, and its case is one button away", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await expect(page.getByRole("tab", { name: "Itinerary", exact: true })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Open the suitcase" }).click();
  await page.getByRole("button", { name: "Trip Log" }).click();
  await expect(page.getByRole("tab", { name: "Trip Log", exact: true })).toHaveAttribute("aria-selected", "true");
});

test("a day's chip jumps to that day, and Back stays in the plan until the case", async ({ page }) => {
  await signIn(page, "You", "/");
  await page.getByRole("link", { name: /Winter by the Han/ }).click();
  const things = page.getByRole("navigation", { name: "In this suitcase" }).getByRole("button");
  await things.filter({ hasText: "Itinerary" }).click();
  const plan = page.getByRole("tab", { name: "Itinerary", exact: true });
  await page.locator("[data-day-chip='8']").click();
  await expect(page).toHaveURL(/#day-/);
  await expect(plan).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("section[id^=day-]:visible").nth(7)).toBeInViewport();
  await page.goBack();
  await expect(page).not.toHaveURL(/#day-/);
  await expect(plan).toHaveAttribute("aria-selected", "true");
  await page.goBack();
  await expect(things.first()).toBeVisible();
});
