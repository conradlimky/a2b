import { expect, test } from "@playwright/test";

const SEOUL = "/trips/5b38e009-0b96-47a3-98b2-7a05a96006e7";

test("home lists both seed trips with no keys or backend", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Winter School @ Hanyang University/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /5 days in Japan/ })).toBeVisible();
});

test("Seoul trip: hero, 17 days, Plan B on 5 Jan, pins on the map", async ({ page }) => {
  await page.goto(SEOUL);
  await expect(page.getByRole("heading", { level: 1, name: "Winter School @ Hanyang University" })).toBeVisible();
  await expect(page.locator("section[id^=day-]")).toHaveCount(17);
  const day11 = page.locator("section", { has: page.getByRole("heading", { name: /Day 11/ }) });
  await day11.getByRole("tab", { name: /Plan B: Skip class: Seoraksan/ }).click();
  await expect(day11.getByText("Ulsanbawi")).toBeVisible();
  await expect(page.locator(".a2b-pin").first()).toBeAttached({ timeout: 20_000 });
  expect(await page.locator(".a2b-pin").count()).toBeGreaterThan(50);
  await expect(page.getByRole("link", { name: "Directions" }).first()).toHaveAttribute("href", /^https:\/\/map\.kakao\.com\/link\/by\//);
});

test("map falls back to the snowfield when tiles can't load", async ({ page }) => {
  await page.route(/tiles\.openfreemap\.org/, (r) => r.abort());
  await page.goto(SEOUL);
  await expect(page.getByText(/offline snowfield view/)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".a2b-pin").first()).toBeAttached({ timeout: 20_000 });
});

test("the sun in the logo switches the theme and remembers it", async ({ page }) => {
  await page.goto("/");
  const sun = page.getByRole("slider", { name: /Theme: drag the sun/ });
  await sun.focus();
  await page.keyboard.press("End");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Home");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
