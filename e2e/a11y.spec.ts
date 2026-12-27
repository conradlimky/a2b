import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { SEOUL, signIn, test } from "./helpers";

/** axe on WCAG 2.1 A/AA; serious and critical findings fail, the rest are printed. */
async function scan(page: Page, label: string) {
  await page.waitForLoadState("networkidle");
  // a header halfway through its colour change is not what people read
  await page.waitForFunction(() => document.getAnimations().every((a) => a.timeline !== document.timeline || a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity));
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude(".maplibregl-canvas")
    .analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const lines = r.violations.map((v) => `${label} · ${v.impact} · ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
  if (lines.length) console.log(lines.join("\n"));
  expect(bad.map((v) => `${v.id} (${v.nodes.length})`), label).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const)
test.describe(`accessibility (axe, ${colorScheme})`, () => {
  test.use({ colorScheme });
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("signed-out pages", async ({ page }) => {
    await page.goto("/sign-in");
    await scan(page, `sign-in ${colorScheme}`);
    await page.goto("/explore");
    await scan(page, `explore ${colorScheme}`);
    await page.goto("/guides/seoul-in-two-winter-days");
    await scan(page, `guide ${colorScheme}`);
  });

  test("trip list and settings", async ({ page }) => {
    await signIn(page, "You", "/");
    await scan(page, `trips ${colorScheme}`);
    await page.goto("/settings");
    await scan(page, `settings ${colorScheme}`);
  });

  test("the open suitcase", async ({ page }) => {
    await signIn(page, "You", "/");
    await page.getByRole("link", { name: /Winter by the Han/ }).click();
    await expect(page.locator("[data-case=open]")).toBeVisible();
    await scan(page, `case ${colorScheme}`);
  });

  for (const tab of ["Overview", "Itinerary", "Today", "Trip Log", "Budget", "Checklists", "Packing", "Shopping", "Journal", "Conditions"]) {
    test(`planner: ${tab}`, async ({ page }) => {
      await signIn(page, "You", SEOUL);
      await page.getByRole("tab", { name: tab, exact: true }).click();
      await scan(page, `${tab} ${colorScheme}`);
    });
  }
});

test("Today and Journal on day 2 at night: the numbers are readable", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.clock.setFixedTime(new Date("2026-12-27T10:00:00+09:00"));
  await signIn(page, "You", SEOUL);
  for (const tab of ["Today", "Journal"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    await scan(page, `${tab} on day 2, dark`);
  }
});

test.describe("keyboard only", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("skip link, tabs by arrow keys, add a stop, open and close its details", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    await page.goto(SEOUL); // a fresh load: the skip link is the first stop
    await expect(page.getByRole("tab", { name: "Itinerary", exact: true })).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("main")).toBeFocused();

    const tabs = page.getByRole("tab");
    await page.getByRole("tab", { name: "Itinerary", exact: true }).focus();
    await page.keyboard.press("ArrowRight");
    const second = tabs.nth(2);
    await expect(second).toBeFocused();
    await expect(second).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("End");
    await expect(tabs.last()).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Home");
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: "Itinerary", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("tab", { name: "Itinerary", exact: true })).toHaveAttribute("aria-selected", "true");

    await page.getByRole("button", { name: "Add a place to Day 2" }).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.type("Cafe Onion");
    await expect(page.getByRole("option", { name: /Cafe Onion Seongsu/ })).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp"); // back to the first suggestion
    await expect(page.getByRole("option", { name: /Cafe Onion Seongsu/ }).first()).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    const stop = page.locator("section[id^=day-]").nth(1).getByRole("button", { name: "Cafe Onion Seongsu", exact: true });
    await expect(stop).toBeVisible();

    await stop.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(stop).toBeFocused();
  });

  test("the sun slider says which theme it gives", async ({ page }) => {
    await page.goto("/sign-in");
    const sun = page.getByRole("slider", { name: /^Theme: drag the sun, or use the arrow keys/ });
    await sun.focus();
    await page.keyboard.press("End");
    await expect(sun).toHaveAttribute("aria-valuetext", "Night, dark theme");
    await page.keyboard.press("Home");
    await expect(sun).toHaveAttribute("aria-valuetext", /, light theme$/);
  });
});

test("accessibility (axe): Today during the trip, light and dark", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.clock.setFixedTime(new Date("2026-12-28T10:00:00+09:00"));
  await signIn(page, "You", SEOUL);
  await expect(page.locator("[data-now-next]")).toBeVisible();
  await scan(page, "Today live light");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.locator("[data-now-next]")).toBeVisible();
  await scan(page, "Today live dark");
});
