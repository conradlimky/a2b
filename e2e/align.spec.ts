import { expect, test, type Page } from "@playwright/test";
import { JAPAN, SEOUL, signIn } from "./helpers";

const day = (page: Page, n: number) => page.locator("section[id^=day-]").nth(n - 1);
const TABS = ["Overview", "Itinerary", "Trip Log", "Budget", "Checklists", "Conditions"];

/** All visible text plus the text people hear (aria-label, title, placeholder, alt). */
const rendered = (page: Page) =>
  page.evaluate(() => {
    const attrs = [...document.querySelectorAll("[aria-label],[title],[placeholder],[alt]")].flatMap((el) =>
      ["aria-label", "title", "placeholder", "alt"].map((a) => el.getAttribute(a) ?? ""),
    );
    return `${document.body.innerText}\n${attrs.join("\n")}`;
  });

test.describe("7 Dec alignment", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("no ≈ and no 'approx' anywhere in the rendered app", async ({ page }) => {
    for (const [who, trip] of [["You", SEOUL], ["Maya", JAPAN]] as const) {
      await signIn(page, who, trip);
      for (const tab of TABS) {
        await page.getByRole("tab", { name: tab }).click();
        if (tab === "Itinerary") {
          // open a route panel and a stop's details too
          await day(page, 3).locator("[data-leg-figures]").first().click();
          await expect(day(page, 3).locator("[data-route-panel]").first()).toBeVisible();
        }
        await page.waitForTimeout(300);
        const text = await rendered(page);
        expect(text, `${trip} ${tab}`).not.toContain("≈");
        expect(text, `${trip} ${tab}`).not.toMatch(/approx/i);
      }
      await page.goto("/");
      const home = await rendered(page);
      expect(home).not.toContain("≈");
      expect(home).not.toMatch(/approx/i);
    }
  });

  test("a leg opens its route panel anywhere but the mode icon; Enter does too; changing the mode changes the cost", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    const id = await day(page, 3).locator("li[data-leg]").filter({ hasText: "₩" }).first().getAttribute("data-leg");
    const leg = day(page, 3).locator(`li[data-leg="${id}"]`);
    const toggle = leg.getByRole("button", { expanded: false });
    await leg.locator("[data-leg-figures]").click();
    await expect(leg.locator("[data-route-panel]")).toBeVisible();
    await leg.getByRole("button", { expanded: true }).click();
    await expect(leg.locator("[data-route-panel]")).toHaveCount(0);
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(leg.locator("[data-route-panel]")).toBeVisible();
    await page.keyboard.press("Space");
    await expect(leg.locator("[data-route-panel]")).toHaveCount(0);
    // the mode control does not toggle the panel
    const select = leg.locator("[data-mode-control] select");
    const transit = await leg.locator("[data-leg-cost]").innerText();
    await select.selectOption("drive");
    await expect(leg.locator("[data-route-panel]")).toHaveCount(0);
    await expect(leg.locator("[data-leg-cost]")).not.toHaveText(transit);
    await expect(leg.locator("[data-leg-cost]")).toHaveText(/^₩[\d,]+$/);
    await select.selectOption("walk");
    await expect(leg.locator("[data-leg-cost]")).toHaveText("Free");
  });

  test("hovering or focusing an amount swaps it to the other currency, and back on leave", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    const money = day(page, 3).locator("[data-money]").first();
    const main = (await money.innerText()).trim();
    const alt = (await money.getAttribute("data-money-alt"))!;
    expect(alt).not.toBe(main);
    await expect(money).toHaveAttribute("aria-label", `${main} (${alt})`);
    await money.hover();
    await expect(money).toHaveText(alt);
    await page.mouse.move(0, 0);
    await expect(money).toHaveText(main);
    await expect(page.getByRole("tooltip")).toHaveCount(0);
  });

  test("checklists: new list, rename by editing the title, delete with undo", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    await page.getByRole("tab", { name: "Checklists" }).click();
    expect(await page.locator("[data-list-title]").evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))).toEqual(["To buy/book", "To-dos"]);
    await page.getByLabel("New list", { exact: true }).fill("Gifts");
    await page.getByRole("button", { name: "New list", exact: true }).click();
    const gifts = page.getByRole("region", { name: "Gifts" });
    await gifts.getByLabel("Add to Gifts").fill("Honey butter chips, ₩3,000");
    await gifts.getByLabel("Add to Gifts").press("Enter");
    await expect(gifts.locator("[data-progress]")).toHaveText("0 of 1 done");
    const title = gifts.locator("[data-list-title]");
    await title.fill("Gifts for home");
    await title.press("Enter");
    const renamed = page.getByRole("region", { name: "Gifts for home" });
    await expect(renamed).toBeVisible();
    await renamed.getByRole("button", { name: "Delete Gifts for home" }).click();
    await expect(page.getByRole("region", { name: "Gifts for home" })).toHaveCount(0);
    await page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("region", { name: "Gifts for home" }).locator("[data-check]")).toHaveCount(1);
    // survives a reload
    await page.reload();
    await page.getByRole("tab", { name: "Checklists" }).click();
    await expect(page.getByRole("region", { name: "Gifts for home" })).toBeVisible();
  });

  test("Trip Log: a place's category menu sets every instance; the name jumps to the stop", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    await page.getByRole("tab", { name: "Trip Log" }).click();
    const konjiam = page.locator('[data-log-place="Konjiam Resort, 6 h"]');
    await konjiam.getByLabel("Category for Konjiam Resort, 6 h").selectOption("outdoor");
    await expect(page.locator('[data-log-group="outdoor"] [data-log-place="Konjiam Resort, 6 h"]')).toHaveCount(1);
    await page.getByRole("radio", { name: "By day" }).click();
    await expect(page.locator("[data-log-group]").first()).toHaveAttribute("data-log-group", "day:1");
    await page.getByRole("radio", { name: "A–Z" }).click();
    await page.getByRole("button", { name: "Everland: show on the itinerary" }).click();
    await expect(page.getByRole("tab", { name: "Itinerary", selected: true })).toBeVisible();
    await expect(day(page, 16).getByRole("button", { name: "Everland", exact: true })).toBeFocused();
    await page.getByRole("tab", { name: "Trip Log" }).click();
    await expect(page.locator('[data-log-place="Konjiam Resort, 6 h"] select')).toHaveValue("outdoor");
  });
});
