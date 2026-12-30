#!/usr/bin/env node
// Screenshots of a city's own 3-day trip, for looking over a new pack:
//   node scripts/citypack/shots.mjs <city>
// Needs a server already running at E2E_BASE_URL (default http://localhost:3100) in demo mode
// (NEXT_PUBLIC_DATA_SOURCE=fixture). Saves the guide page, the itinerary with its map and
// Overview's travel guide at 1440×900 and 390×844 into tmp/citypacks/shots/<city>/.
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const city = process.argv[2];
if (!city) {
  console.error("usage: node scripts/citypack/shots.mjs <city>");
  process.exit(1);
}
const BASE = (process.env.E2E_BASE_URL ?? "http://localhost:3100").replace(/\/$/, "");
const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../tmp/citypacks/shots", city);
const GUIDE = `/guides/a2b-${city}-3-days`;
const SIZES = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
mkdirSync(OUT, { recursive: true });

// headless, on the Mac's own graphics chip so the 3D city draws (the "3d" project's flags)
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])],
});
try {
  const page = await (await browser.newContext({ viewport: SIZES[0], serviceWorkers: "block" })).newPage();
  const shot = (name) => page.screenshot({ path: join(OUT, `${name}-${page.viewportSize().width}.png`) });
  /** the map has drawn, or as far as it gets in 15 s */
  const settled = async () => {
    await page.locator("[data-city=ready]:visible, .maplibregl-canvas:visible").first().waitFor({ timeout: 15_000 }).catch(() => {});
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);
  };
  const day1 = page.locator("section[id^=day-]:visible").first();

  await page.goto(`${BASE}/sign-in?next=${encodeURIComponent(GUIDE)}`);
  await page.getByRole("button", { name: /^You\b/ }).click();
  await day1.waitFor();
  await settled();
  await shot("guide");
  await page.getByRole("button", { name: "Use this guide" }).click();
  await page.waitForURL(/\/trips\/[0-9a-f-]{36}$/);
  const trip = page.url();

  for (const size of SIZES) {
    await page.setViewportSize(size);
    if (size !== SIZES[0]) {
      await page.goto(BASE + GUIDE);
      await day1.waitFor();
      await settled();
      await shot("guide");
      await page.goto(trip);
    }
    await page.locator("#tab-itinerary:visible").click();
    await day1.waitFor();
    await settled();
    await shot("itinerary");
    // on a phone the map is behind its button
    const map = page.getByRole("button", { name: "Map", exact: true });
    if (await map.isVisible().catch(() => false)) {
      await map.click();
      await settled();
      await shot("map");
      await page.goto(trip);
    }
    await page.locator("#tab-overview:visible").click();
    const guide = page.locator("[data-travel-guide]:visible");
    await guide.waitFor({ timeout: 10_000 }).catch(() => console.warn(`${city}: no travel guide in Overview`));
    if (await guide.count()) await guide.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await shot("overview");
  }
  console.log(`${city}: screenshots in ${OUT}`);
} finally {
  await browser.close();
}
