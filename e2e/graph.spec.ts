import { expect, test, type Page } from "@playwright/test";
import { SEOUL, signIn } from "./helpers";

const day = (page: Page, n: number) => page.locator("section[id^=day-]").nth(n - 1);
const graph = (page: Page, n: number) => day(page, n).locator('[data-graph="card"]');

/** Hover the plot at a minute of the day (the axis runs 05:00–24:00). */
async function hoverAt(page: Page, n: number, minute: number) {
  const plot = graph(page, n).locator("[data-plot]");
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  await page.mouse.move(box.x + ((minute - 300) / 1140) * box.width + 0.5, box.y + 30);
}

test.describe("Day graph (D66)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await signIn(page, "You", SEOUL);
  });

  test("switching the mode on one card switches every card", async ({ page }) => {
    const cards = page.locator('[data-graph="card"]');
    const n = await cards.count();
    expect(n).toBe(17);
    await expect(page.locator('[data-graph="card"][data-mode="weather"]')).toHaveCount(n);
    await day(page, 3).getByRole("button", { name: "Temperature", exact: true }).click();
    await expect(page.locator('[data-graph="card"][data-mode="temp"]')).toHaveCount(n);
    await expect(day(page, 10).getByRole("button", { name: "Temperature", exact: true })).toHaveAttribute("aria-pressed", "true");
    // remembered after a reload
    await page.reload();
    await expect(page.locator('[data-graph="card"][data-mode="temp"]')).toHaveCount(n);
  });

  test("hovering 13:00 in Temperature reads a temperature; the keyboard moves 15 min", async ({ page }) => {
    await day(page, 3).getByRole("button", { name: "Temperature", exact: true }).click();
    await hoverAt(page, 3, 780);
    const read = graph(page, 3).locator("[data-readout]");
    await expect(read).toHaveText(/^13:00 · −?\d+°(, feels −?\d+°)?/);
    await expect(read).toHaveAttribute("aria-live", "polite");
    await page.mouse.move(0, 0);
    const plot = graph(page, 3).locator("[data-plot]");
    await plot.focus();
    await expect(read).toHaveText(/^12:00 · /);
    await page.keyboard.press("ArrowRight");
    await expect(read).toHaveText(/^12:15 · /);
    await page.keyboard.press("Shift+ArrowLeft");
    await expect(read).toHaveText(/^11:15 · /);
  });

  test("Traffic on Thu 31 Dec shows both rush windows and the bell-ringing band", async ({ page }) => {
    await day(page, 6).getByRole("button", { name: "Traffic", exact: true }).click();
    const g = graph(page, 6);
    await expect(g.locator('[data-label="rush"]')).toHaveText(["Rush 07:00–09:00", "Rush 17:00–20:00"]);
    await expect(g.locator('[data-band="event"]')).toHaveCount(1);
    await expect(g.locator('[data-band="event"]')).toContainText("Bell-ringing crowds");
    await expect(day(page, 6).locator("[data-day-event]")).toHaveText("Bell-ringing crowds 22:50–00:20");
    await hoverAt(page, 6, 1110);
    await expect(g.locator("[data-readout]")).toContainText("Rush hour: trains packed (3 of 4 sources)");
    await hoverAt(page, 6, 1400);
    await expect(g.locator("[data-readout]")).toContainText("Bosingak bell-ringing");
  });

  test("Fri 1 Jan shows no commuter rush and the sunrise-crowd band", async ({ page }) => {
    await day(page, 7).getByRole("button", { name: "Traffic", exact: true }).click();
    const g = graph(page, 7);
    await expect(g.locator('[data-label="no-rush"]')).toContainText("No commuter rush");
    await expect(g.locator('[data-label="rush"]')).toHaveCount(0);
    await expect(g.locator('[data-band="event"]')).toContainText("Sunrise crowds 06:00–08:30");
    await expect(day(page, 7).locator("[data-day-event]")).toHaveText("Sunrise crowds 06:00–08:30");
  });

  test("the Conditions graph: day picker, its own mode, the finding and the overview", async ({ page }) => {
    await page.getByRole("tab", { name: "Conditions" }).click();
    const cg = page.locator("[data-conditions-graph]");
    await cg.getByRole("button", { name: "Traffic", exact: true }).click();
    await page.locator("[data-day-picker]").selectOption({ label: "6 · Thu 31 Dec" });
    await expect(page.locator("[data-finding]")).toHaveText(
      "Thu 31 Dec: trains packed 07:00–09:00 and 17:00–20:00; Bosingak bell-ringing 22:50–00:20",
    );
    await page.locator("[data-overview]").getByRole("button", { name: /Fri 1 Jan/ }).click();
    await expect(page.locator("[data-finding]")).toHaveText("Fri 1 Jan: no commuter rush; New Year sunrise crowds 06:00–08:30");
    // the day cards keep their own choice
    await page.getByRole("tab", { name: "Itinerary" }).click();
    await expect(page.locator('[data-graph="card"][data-mode="weather"]')).toHaveCount(17);
  });
});

test.describe("Day graph motion", () => {
  const frames = (page: Page) =>
    page.evaluate(async () => {
      const cv = document.querySelector<HTMLCanvasElement>('[data-graph="card"] [data-graph-canvas]')!;
      const a = cv.toDataURL();
      await new Promise((r) => setTimeout(r, 600));
      return [a, cv.toDataURL()];
    });

  test("snow drifts; with reduced motion the canvas is one still frame", async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await signIn(page, "You", SEOUL);
    await expect(page.locator('[data-graph="card"] [data-graph-canvas]').first()).toBeVisible();
    const [a, b] = await frames(page);
    expect(a).not.toBe(b);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(page.locator('[data-graph="card"] [data-graph-canvas]').first()).toBeVisible();
    await page.waitForTimeout(300);
    const [c, d] = await frames(page);
    expect(c).toBe(d);
  });
});
