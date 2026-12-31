import { expect } from "@playwright/test";
import { SEOUL, signIn, test } from "./helpers";

test.describe("Halfway through a trip", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-29T10:00:00+09:00"));
    await signIn(page, "You", SEOUL);
  });

  test("every section fits in the bar on a laptop; undo and redo come with the first change", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const bar = page.getByRole("tablist").first();
    await expect.poll(() => bar.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await expect(undo).toHaveCount(0);
    await page.getByRole("button", { name: "+15 min" }).click();
    await undo.first().click();
    await expect(page.getByRole("button", { name: "Redo" })).toBeEnabled();
  });

  test("Conditions starts at today, with the earlier days folded away", async ({ page }) => {
    await page.getByRole("tab", { name: "Conditions" }).click();
    const days = page.locator("[data-conditions-day]");
    await expect(days.filter({ visible: true }).first()).toHaveAttribute("data-conditions-day", "4");
    await page.getByText("3 earlier days").click();
    await expect(page.locator('[data-conditions-day="1"]')).toBeVisible();
  });

  test("finished days are folded in the Itinerary, and open for whatever leads to one", async ({ page }) => {
    const card = (n: number) => page.locator("section[id^=day-]", { has: page.getByRole("heading", { name: new RegExp(`^Day ${n}(?!\\d)`) }) });
    await page.getByRole("tab", { name: "Itinerary", exact: true }).click();
    await expect(card(4)).toBeInViewport();
    await expect(card(2)).toHaveCount(0);
    const fold = page.getByRole("button", { name: "3 earlier days" });
    await fold.click();
    await expect(card(2)).toHaveCount(1);
    await fold.click();
    await expect(card(2)).toHaveCount(0);
    // the day's chip
    await page.locator('[data-day-chip="2"]').click();
    await expect(card(2)).toBeInViewport();
    await fold.click();
    await expect(card(2)).toHaveCount(0);
    await page.locator('[data-day-chip="2"]').click(); // the same one again
    await expect(card(2)).toBeInViewport();
    await fold.click();
    // paper gets every day
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await expect(card(1)).toHaveCount(1);
  });

  test("the day being worked on stays put past midnight", async ({ page }) => {
    test.setTimeout(60_000);
    await page.getByRole("tab", { name: "Itinerary", exact: true }).click();
    const today = page.locator("section[id^=day-]").first();
    await today.getByRole("button", { name: /^Add a place/ }).click();
    const add = today.locator("input[role=combobox]");
    await add.fill("half a na");
    await page.clock.setFixedTime(new Date("2026-12-30T00:01:00+09:00"));
    await page.waitForTimeout(31_000); // the page looks at the clock every 30 s
    await expect(add).toHaveValue("half a na");
  });

  test("the journal opens on writing about today; sharing comes last", async ({ page }) => {
    await page.getByRole("tab", { name: "Journal", exact: true }).click();
    const y = async (l: ReturnType<typeof page.locator>) => (await l.boundingBox())!.y;
    const entry = page.getByLabel("Day 4 entry");
    await expect(entry).toBeInViewport();
    expect(await y(entry)).toBeLessThan(await y(page.getByRole("heading", { name: "Where you went" })));
    expect(await y(page.getByRole("heading", { name: "Where you went" }))).toBeLessThan(await y(page.getByLabel("Public journal link")));
  });

  test("Today lists what a shop near a stop sells, to tick off there", async ({ page }) => {
    await page.getByRole("tab", { name: "Today", exact: true }).click();
    const shops = page.locator("[data-on-the-way]");
    const jongno = shops.locator('[data-shop="Jongno 5-ga outdoor shops"]');
    await expect(jongno).toContainText("from Gwangjang Market");
    const thing = jongno.getByRole("checkbox").first();
    const name = (await jongno.getByRole("listitem").first().innerText()).trim();
    await thing.click(); // not check(): it goes from here once bought
    await expect(shops.getByRole("checkbox", { name, exact: true })).toHaveCount(0);
    await page.getByRole("tab", { name: "Shopping", exact: true }).click();
    await expect(page.getByRole("region", { name: "Bought" }).locator(`[data-buy="${name}"]`)).toBeVisible();
    // a day that's over has no shopping left to do
    await page.getByRole("tab", { name: "Today", exact: true }).click();
    await page.getByLabel("Day", { exact: true }).selectOption({ index: 1 });
    await expect(page.locator("[data-today-stop]").first()).toBeVisible();
    await expect(shops).toHaveCount(0);
  });

  test("the budget says what's left for each day, and shows every day without scrolling", async ({ page }) => {
    await page.getByRole("tab", { name: "Overview" }).click();
    await page.getByLabel(/^Budget/).fill("1500000");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("tab", { name: "Budget" }).click();
    await expect(page.locator("[data-per-day]")).toHaveText(/^₩[\d,]+ a day for the 14 days left$/);
    await page.setViewportSize({ width: 390, height: 844 });
    const chart = page.locator("[data-day-bar]").first().locator("xpath=../..");
    await expect(page.locator("[data-day-bar]")).toHaveCount(17);
    expect(await chart.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    await page.getByRole("tab", { name: "Today" }).click();
    await expect(page.locator("[data-today-spent] [data-per-day]")).toHaveText(/^₩[\d,]+ left a day$/);
  });
});
