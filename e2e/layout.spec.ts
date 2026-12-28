import { expect } from "@playwright/test";
import { JAPAN, SEOUL, signIn, test } from "./helpers";

const SECTIONS = ["overview", "itinerary", "today", "log", "budget", "packing", "shopping", "journal", "conditions"];

test("no section scrolls sideways on a small phone, whatever things are called", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await signIn(page, "Maya", "/");
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem("a2b.fixture.v6")!);
    const long = "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch".repeat(2);
    const rename = (o: unknown): void => {
      if (Array.isArray(o)) return o.forEach(rename);
      if (!o || typeof o !== "object") return;
      const row = o as Record<string, unknown>;
      if ("tripId" in row) for (const k of ["name", "title", "text", "description"]) if (typeof row[k] === "string" && row[k]) row[k] = long;
      Object.values(row).forEach(rename);
    };
    rename(store);
    localStorage.setItem("a2b.fixture.v6", JSON.stringify(store));
  });
  await page.goto(JAPAN);
  for (const s of SECTIONS) {
    await page.locator(`#tab-${s}:visible`).click();
    await expect(page.locator(`#tab-${s}:visible`)).toHaveAttribute("aria-selected", "true");
    await expect.poll(() => page.locator("#main:visible").evaluate((m) => m.scrollWidth - m.clientWidth), s).toBe(0);
    // only the section scrolls, never the page around it
    expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight), s).toBe(0);
  }
});

test("the Map button never sits on a section's last line", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "You", SEOUL);
  const button = page.getByRole("button", { name: "Map", exact: true });
  for (const s of ["today", "journal", "conditions"]) {
    await page.locator(`#tab-${s}:visible`).click();
    await expect(page.locator(`#tab-${s}:visible`)).toHaveAttribute("aria-selected", "true");
    const main = page.locator("#main:visible");
    const top = (await button.boundingBox())!.y;
    // to the end again each time: a section still loading grows
    const room = () => main.evaluate((m) => {
      m.scrollTo(0, m.scrollHeight);
      const inner = m.querySelector("#planner-panel")!.lastElementChild!;
      return inner.getBoundingClientRect().bottom - parseFloat(getComputedStyle(inner).paddingBottom);
    });
    await expect.poll(room, { message: s }).toBeLessThan(top);
  }
});

test("the open section's tab stays in sight when the tablet is turned", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await signIn(page, "You", SEOUL);
  await page.locator("#tab-conditions:visible").click();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator("#tab-conditions:visible")).toBeInViewport({ ratio: 0.95 });
});

test("a booking's dates fit a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await signIn(page, "You", SEOUL);
  await page.locator("#tab-log:visible").click();
  await expect(page.locator("[data-span]:visible").first()).toBeVisible();
  expect(await page.locator("#main:visible").evaluate((m) => m.scrollWidth - m.clientWidth)).toBe(0);
});

test("a section opens at its top, not where the last one was scrolled to", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.locator("#tab-itinerary:visible").click();
  const main = page.locator("#main:visible");
  await main.evaluate((m) => m.scrollTo(0, 2500));
  await page.locator("#tab-budget:visible").click();
  await expect(page.getByRole("button", { name: "Add expense" }).first()).toBeInViewport();
});

test("Enter twice on a search result adds the place once", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.locator("#tab-itinerary:visible").click();
  const day = page.locator("section[id^=day-]:visible").nth(3);
  const rows = day.locator("li[data-item]");
  const before = await rows.count();
  await day.getByRole("button", { name: "Add a place" }).click();
  const box = day.locator("input[role=combobox]");
  await box.fill("N Seoul Tower");
  await expect(day.locator("[role=listbox] [role=option]").first()).toBeVisible();
  await box.press("Enter");
  await box.press("Enter");
  await expect(rows).toHaveCount(before + 1);
  await page.waitForTimeout(600);
  await expect(rows).toHaveCount(before + 1);
});

test("an address that doesn't exist leads back to the trips", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByText("This page doesn't exist.")).toBeVisible();
  await page.getByRole("link", { name: "Back to all trips" }).click();
  await expect(page).not.toHaveURL(/no-such-page/);
});

test("a narrow phone: the Trip Log's headings aren't covered by their buttons", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Trip Log" }).click();
  const title = page.locator("#flights-h");
  await title.scrollIntoViewIfNeeded();
  const a = (await title.boundingBox())!;
  const b = (await page.getByRole("button", { name: "Import from email" }).boundingBox())!;
  expect(b.y >= a.y + a.height || b.x >= a.x + 80).toBe(true);
});
