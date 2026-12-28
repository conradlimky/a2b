import { expect, type Locator, type Page } from "@playwright/test";
import { hexToRgb, SEOUL, signIn, test } from "./helpers";

const day = (page: Page, n: number) =>
  page.locator("section[id^=day-]").nth(n - 1);
/** the map's stop pins (drawn by MapLibre) through their buttons; the glyph carries the colour */
const pins = (page: Page) => page.locator("[data-map-pin] [data-pin-glyph]");

/** Pointer drag with small steps so dnd-kit's sensor activates and collisions update. */
async function drag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 - 12, {
    steps: 4,
  });
  const b = (await to.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 20 });
  await page.waitForTimeout(150);
  if (process.env.E2E_DEBUG) await page.screenshot({ path: "test-results/drag.png" });
  await page.mouse.up();
}

test.describe("editing the Seoul trip", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await signIn(page, "You", SEOUL);
    await expect(pins(page).first()).toBeAttached({ timeout: 20_000 });
  });

  test("drag Tosokchon from Fri 1 Jan onto Sat 2 Jan: it gets a number, a pin and a connector there", async ({
    page,
  }) => {
    const fri = day(page, 7);
    const sat = day(page, 8);
    await expect(sat.getByRole("button", { name: "Tosokchon", exact: true })).toHaveCount(0);
    const handle = fri.getByRole("button", { name: "Drag Tosokchon" });
    await handle.scrollIntoViewIfNeeded();
    const chip = page.locator("[data-day-chip='8']");
    await chip.scrollIntoViewIfNeeded();
    await drag(page, handle, chip);

    await expect(fri.getByRole("button", { name: "Tosokchon", exact: true })).toHaveCount(0);
    await expect(sat.getByRole("button", { name: "Tosokchon", exact: true })).toBeVisible();
    const row = sat.locator("li[data-item]", { hasText: "Tosokchon" });
    await expect(row.locator(".num").first()).toHaveText(/^\d+$/);
    const n = await row.locator(".num").first().textContent();
    await expect(
      page.locator(`[data-map-pin][aria-label="${n}. Tosokchon"]`),
    ).toHaveCount(1);
    // the stop before it now has a connector to it, with a directions link
    await expect(sat.locator("li[data-leg]")).toHaveCount(Number(n) - 1);
    await expect(page.getByText(/Moved to Day 8/)).toBeVisible();
  });

  test("§4.9: Day 2 set to #E11D48 recolours pins, route, header dot, chip and legend within 1 s", async ({
    page,
  }) => {
    const d2 = day(page, 2);
    await d2.getByRole("button", { name: "Change day 2 colour" }).click();
    const hex = page.getByRole("textbox", { name: "Hex" });
    await hex.fill("#E11D48");
    await hex.press("Enter");
    const red = hexToRgb("#E11D48");
    const fast = { timeout: 1000 };
    await expect(
      d2.getByRole("button", { name: "Change day 2 colour" }).locator("i"),
    ).toHaveCSS("background-color", red, fast);
    await expect(page.locator("[data-day-chip='2'] i")).toHaveCSS(
      "background-color",
      red,
      fast,
    );
    await expect(
      page.getByRole("button", { name: "Day 2", exact: true }),
    ).toHaveCSS("background-color", red, fast);
    await expect(
      page.locator('[data-map-pin][aria-label="1. Daelim Changgo"] [data-pin-glyph]'),
    ).toHaveCSS("background-color", red, fast);
    // white glyph on this red (luminance), as on the map pins
    await expect(
      page.locator('[data-map-pin][aria-label="1. Daelim Changgo"] [data-pin-glyph]'),
    ).toHaveCSS("color", "rgb(255, 255, 255)");
    // a swatch wins over the hex typed before it, also after passing through the field
    await page.getByRole("group", { name: /colour/i }).getByRole("button").first().click();
    await expect(hex).not.toHaveValue(/E11D48/i);
    const swatch = await hex.inputValue();
    await hex.focus();
    await hex.blur();
    await expect(hex).toHaveValue(swatch);
    await page.getByRole("button", { name: "Reset to the default" }).click();
    await expect(
      page.locator('[data-map-pin][aria-label="1. Daelim Changgo"] [data-pin-glyph]'),
    ).toHaveCSS("background-color", hexToRgb("#0077BB"), fast);
  });

  test("Tue 5 Jan has Plan A and Plan B (B1…); hiding Plan B removes its pins; B can become Plan A", async ({
    page,
  }) => {
    const tue = day(page, 11);
    await expect(tue.getByRole("tab", { name: /Plan A/ })).toBeVisible();
    await expect(pins(page).filter({ hasText: /^B1$/ })).toHaveCount(1);
    await tue.getByRole("tab", { name: /Plan B/ }).click();
    await expect(
      tue.locator(".num").filter({ hasText: /^B1$/ }).first(),
    ).toBeVisible();
    await tue.getByRole("button", { name: "On map (Plan B)" }).click();
    await expect(pins(page).filter({ hasText: /^B\d+$/ })).toHaveCount(0);
    await tue.getByRole("button", { name: "Hidden on map (Plan B)" }).click();
    await expect(pins(page).filter({ hasText: /^B1$/ })).toHaveCount(1);

    await tue.getByRole("button", { name: "Plans for day 11" }).click();
    await page
      .getByRole("menuitem", { name: "Make Plan B the main plan" })
      .click();
    await expect(
      tue.getByRole("tab", { name: /Plan A: Skip class: Seoraksan/ }),
    ).toBeVisible();
    await expect(
      tue.getByRole("tab", { name: /Plan B: Go to class/ }),
    ).toBeVisible();
  });

  test("add a Plan B to a day; a Seoul leg links to Kakao Map with a fare", async ({
    page,
  }) => {
    const d3 = day(page, 3);
    await d3.getByRole("button", { name: "Plans for day 3" }).click();
    await page.getByRole("menuitem", { name: "Add Plan B" }).click();
    await expect(
      d3.getByRole("tab", { name: "Plan B", selected: true }),
    ).toBeVisible();
    await expect(d3.getByText(/^Nothing here yet/)).toBeVisible();
    await d3.getByRole("tab", { name: /Plan A/ }).click();
    const leg = d3.locator("li[data-leg]").filter({ hasText: "₩" }).first();
    await leg.locator("[data-leg-figures]").click();
    await expect(leg.getByRole("link", { name: "Kakao Map" })).toHaveAttribute(
      "href",
      /map\.kakao\.com/,
    );
    await expect(leg).toContainText("₩");
    await expect(d3.getByText(/stops ·|\d+ stops/).first()).toBeVisible();
  });

  test("select two places and move them together", async ({ page }) => {
    const d2 = day(page, 2);
    const mod = process.platform === "darwin" ? "Meta" : "Control";
    await d2
      .getByRole("button", { name: "Daelim Changgo", exact: true })
      .click({ modifiers: [mod] });
    await d2
      .getByRole("button", { name: "Gwanghwamun Market", exact: true })
      .click({ modifiers: [mod] });
    const bar = page.getByRole("region", { name: "Selected places" });
    await expect(bar).toContainText("2 selected");
    await bar.getByRole("button", { name: "Move to day" }).click();
    await page.getByRole("menuitem", { name: /^Day 4\b/ }).click();
    await expect(page.getByText("Moved 2 places to Day 4")).toBeVisible();
    const d4 = day(page, 4);
    await expect(
      d4.getByRole("button", { name: "Daelim Changgo", exact: true }),
    ).toBeVisible();
    await expect(
      d4.getByRole("button", { name: "Gwanghwamun Market", exact: true }),
    ).toBeVisible();
    await expect(
      d2.getByRole("button", { name: "Daelim Changgo", exact: true }),
    ).toHaveCount(0);
  });
});

test("viewers see no drag handles, row menus or colour pickers", async ({
  page,
}) => {
  await signIn(page, "Priya", "/trips/5a368685-8938-4b47-9378-e23925aa85f3");
  await expect(page.locator("section[id^=day-]").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Drag / })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^More for / })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Change day/ })).toHaveCount(
    0,
  );
});
