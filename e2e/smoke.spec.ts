import { expect, test } from "@playwright/test";
import { JAPAN, SEOUL, signIn } from "./helpers";

test("signed-out visitors go to sign in, then back where they were", async ({
  page,
}) => {
  await page.goto(SEOUL);
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await page.getByRole("button", { name: /^You\b/ }).click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Winter School @ Hanyang University",
    }),
  ).toBeVisible();
});

test("each demo user sees only their own trips (no keys or backend)", async ({
  page,
}) => {
  await signIn(page, "You");
  await expect(
    page.getByRole("link", { name: /Winter School @ Hanyang University/ }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /5 days in Japan/ })).toHaveCount(
    0,
  );
  await signIn(page, "Maya");
  await expect(
    page.getByRole("link", { name: /5 days in Japan/ }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Winter School/ })).toHaveCount(
    0,
  );
  await page.goto(SEOUL);
  await expect(
    page.getByText(/doesn't exist or you don't have access/),
  ).toBeVisible();
  await page.goto(JAPAN);
  await expect(
    page.getByRole("heading", { level: 1, name: /5 days in Japan/ }),
  ).toBeVisible();
});

test("Seoul trip: hero, 17 days, Plan B on 5 Jan, pins on the map", async ({
  page,
}) => {
  await signIn(page, "You", SEOUL);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Winter School @ Hanyang University",
    }),
  ).toBeVisible();
  await expect(page.locator("section[id^=day-]")).toHaveCount(17);
  const day11 = page.locator("section", {
    has: page.getByRole("heading", { name: /Day 11/ }),
  });
  await day11
    .getByRole("tab", { name: /Plan B: Skip class: Seoraksan/ })
    .click();
  await expect(day11.getByRole("button", { name: /^Ulsanbawi/ })).toBeVisible();
  await expect(page.locator("[data-map-pin]").first()).toBeAttached({
    timeout: 20_000,
  });
  expect(await page.locator("[data-map-pin]").count()).toBeGreaterThan(50);
  // route panels hold the directions link
  await page.locator("li[data-leg] [data-leg-figures]").first().click();
  await expect(
    page.getByRole("link", { name: "Kakao Map" }).first(),
  ).toHaveAttribute("href", /^https:\/\/map\.kakao\.com\/link\/by\//);
});

test("map falls back to the snowfield when tiles can't load", async ({
  page,
}) => {
  await page.route(/tiles\.openfreemap\.org/, (r) => r.abort());
  await signIn(page, "You", SEOUL);
  await expect(page.getByText(/offline snowfield view/)).toBeVisible({
    timeout: 20_000,
  });
  // the pins are drawn without a glyph server (pin images come from a canvas)
  await expect(page.locator("[data-rendered-pins]")).toHaveAttribute("data-rendered-pins", /^[1-9]\d*$/, {
    timeout: 20_000,
  });
});

test("the sun in the logo switches the theme and remembers it", async ({
  page,
}) => {
  await page.goto("/sign-in");
  const sun = page.getByRole("slider", { name: /Theme: drag the sun/ });
  await sun.focus();
  await page.keyboard.press("End");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Home");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
