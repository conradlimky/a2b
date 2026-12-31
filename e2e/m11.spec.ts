import { expect, type Page } from "@playwright/test";
import { SEOUL, signIn, signOut, test } from "./helpers";

// Next keeps the previous page mounted but hidden, so match visible days only
const day = (page: Page, n: number) => page.locator("section[id^=day-]:visible").nth(n - 1);

/** A real 1200×900 PNG drawn in the page, so the browser has something to resize. */
async function photo(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 3200;
    c.height = 2400;
    const g = c.getContext("2d")!;
    g.fillStyle = "#2b6cb0";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#fff";
    g.fillRect(400, 400, 800, 800);
    return c.toDataURL("image/png").split(",")[1];
  });
  return Buffer.from(b64, "base64");
}

test.describe("M11 guides, ideas, journal", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("publishing a guide leaves out bookings, costs and links; anyone can open it from Explore", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    await page.getByRole("tab", { name: "Overview" }).click();
    const guide = page.getByRole("region", { name: "Guide" });
    await guide.getByLabel("Summary").fill("Seventeen winter days around the river.");
    await guide.getByRole("button", { name: "Publish guide" }).click();
    const link = guide.getByRole("link", { name: /^Live: Winter by the Han/ });
    await expect(link).toBeVisible();
    const href = (await link.getAttribute("href"))!;
    expect(href).toMatch(/^\/guides\/winter-by-the-han-river-[0-9a-f]{6}$/);

    await signOut(page);
    await page.goto("/explore");
    await expect(page.locator("[data-guide-card]:not([data-city-guide])")).toHaveCount(1);
    await expect(page.locator('[data-city-guide="seoul"]').getByRole("slider")).toBeDisabled();
    await page.getByRole("searchbox", { name: "Search guides" }).fill("han river");
    await expect(page.locator("[data-guide-card]")).toHaveCount(1);
    await page.getByRole("link", { name: "Winter by the Han River" }).click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.locator("[data-guide-badge]")).toContainText("Guide by You");
    await expect(page.getByRole("link", { name: "Sign in to use this guide" })).toBeVisible();
    await expect(day(page, 1)).toContainText("Incheon Airport Terminal 1");
    // booking entries, amounts and the add box are not in a guide
    const text = await page.locator("main, body").first().innerText();
    expect(text).toContain("Breakfast near RIVER27"); // ordinary stops stay (bookings: unit and pgTAP tests)
    expect(text).not.toMatch(/₩\s?54,000|54,000/);
    await expect(page.getByRole("tab", { name: "Budget" })).toHaveCount(0);
    await expect(page.getByPlaceholder(/Add a place/)).toHaveCount(0);
  });

  test("using a guide copies its days and Plan B into a new trip", async ({ page }) => {
    await signIn(page, "Maya", "/");
    await page.goto("/guides/seoul-in-two-winter-days");
    // fares are in the city's money, though the guide itself has no currency
    await expect(day(page, 1).locator("[data-leg-cost]").first()).toHaveText(/^₩/);
    await page.getByRole("button", { name: "Use this guide" }).click();
    await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/);
    await expect(page.locator("[data-day-chip]:visible")).toHaveCount(2);
    await expect(day(page, 1)).toContainText("Gyeongbokgung Palace");
    await day(page, 2).getByRole("tab", { name: /Plan B: Too cold outside/ }).click();
    await expect(day(page, 2)).toContainText("Leeum Museum of Art");
  });

  test("ideas leave out places already in the trip; adding one puts it on the day", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    await page.locator("[data-ideas] summary").click();
    const ideas = page.locator("[data-idea]");
    await expect(ideas.first()).toBeVisible();
    await expect(page.locator('[data-idea="Gyeongbokgung Palace"]')).toHaveCount(0); // on day 7 already
    const seochon = page.locator('[data-idea="Seochon Village"]');
    await expect(seochon).toContainText("In “Seoul in two winter days”");
    await seochon.getByLabel("Day for Seochon Village").selectOption({ label: "Day 3" });
    await seochon.getByRole("button", { name: "Add Seochon Village" }).click();
    await expect(day(page, 3).getByText("Seochon Village", { exact: true })).toBeVisible();
    await expect(seochon).toHaveCount(0);
  });

  test("journal: tick off stops, write, add a photo (shrunk to 1600 px), share a public link", async ({ page, context }) => {
    await signIn(page, "You", SEOUL);
    await page.getByRole("tab", { name: "Journal" }).click();
    await expect(page.getByLabel("Day", { exact: true })).toHaveValue(/.+/);
    await page.getByRole("checkbox", { name: /Incheon Airport Terminal 1/ }).check();
    await page.getByRole("checkbox", { name: /Lamb Skewer Street/ }).check();
    await expect(page.locator("[data-route-sketch] svg")).toHaveAttribute("aria-label", /2 visited, in order: Incheon Airport Terminal 1, Lamb Skewer Street/);

    const entry = page.getByLabel("Day 1 entry");
    await entry.fill("Landed in the snow. Lamb skewers in Kondae.");
    await entry.blur();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();

    await page.locator('input[type=file][id^="photos-"]').setInputFiles({ name: "snow.png", mimeType: "image/png", buffer: await photo(page) });
    const img = page.locator("[data-journal-photo] img");
    await expect(img).toHaveCount(1);
    await expect(img).toHaveAttribute("width", "1600");
    await expect(img).toHaveAttribute("height", "1200");

    await page.getByRole("checkbox", { name: "Public journal link" }).check();
    const url = await page.locator("[data-journal-url]").inputValue();
    expect(url).toMatch(/\/j\/[A-Za-z0-9_-]{16,}$/);

    const other = await context.newPage();
    await other.goto(url);
    const d1 = other.locator("[data-public-day='1']");
    await expect(d1).toContainText("Landed in the snow. Lamb skewers in Kondae.");
    await expect(d1.locator("img")).toHaveJSProperty("naturalWidth", 1600);
    await expect(other.locator("[data-public-day]")).toHaveCount(1);
    expect(await other.locator("body").innerText()).not.toMatch(/54,000|Maya|Ken/);

    await page.bringToFront();
    await page.getByRole("checkbox", { name: "Public journal link" }).uncheck();
    await expect(page.locator("[data-journal-url]")).toHaveCount(0);
    await other.reload();
    await expect(other.getByText("This journal isn't shared any more.")).toBeVisible();
  });
});
