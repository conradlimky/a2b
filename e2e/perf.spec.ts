import { expect, test } from "@playwright/test";
import { largeTrip } from "../src/seed/large";
import { signIn } from "./helpers";

/** Put the large trip (14 days, 300 stops) into the demo store, as You's trip. */
test.describe("performance: 14 days, 300 stops, 300 pins", () => {
  test("opens quickly and drags at a smooth frame rate", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1400, height: 900 });
    const b = largeTrip();
    await signIn(page, "You", "/");
    await page.evaluate((trip) => {
      const key = "a2b.fixture.v6";
      const s = JSON.parse(localStorage.getItem(key)!);
      s.trips = [...s.trips.filter((t: { trip: { id: string } }) => t.trip.id !== trip.trip.id), trip];
      localStorage.setItem(key, JSON.stringify(s));
    }, b);

    const t0 = Date.now();
    await page.goto(`/trips/${b.trip.id}`);
    await expect(page.locator("section[id^=day-]:visible")).toHaveCount(14);
    await expect(page.locator("[data-map-pin]")).toHaveCount(300, { timeout: 20_000 }); // every plan is on the map
    const openMs = Date.now() - t0;
    // drawn by one WebGL layer (D95); "idle" waits for the base map's tiles, so it isn't timed
    await expect(page.locator("[data-rendered-pins]")).toHaveAttribute("data-rendered-pins", "300", { timeout: 20_000 });

    // drag the first stop of day 1 down the list for ~1.5 s while counting frames
    const handle = page.getByRole("button", { name: "Drag Day 1 A stop 1", exact: true });
    await handle.scrollIntoViewIfNeeded();
    const box = (await handle.boundingBox())!;
    await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __stop: boolean };
      w.__frames = [];
      w.__stop = false;
      const tick = (t: number) => {
        w.__frames.push(t);
        if (!w.__stop) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    for (let k = 1; k <= 90; k++) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + k * 4, { steps: 1 });
      await page.waitForTimeout(16);
    }
    // the drag really is live: the row is lifted out of the list
    await expect(page.locator("li[data-item].opacity-40")).toHaveCount(1);
    const frames = await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __stop: boolean };
      w.__stop = true;
      const f = w.__frames;
      const gaps = f.slice(1).map((t, k) => t - f[k]);
      gaps.sort((a, c) => a - c);
      return { fps: (f.length - 1) / ((f[f.length - 1] - f[0]) / 1000), p95: gaps[Math.floor(gaps.length * 0.95)] };
    });
    await page.mouse.up();
    console.log(`large trip: open ${openMs} ms, drag ${frames.fps.toFixed(0)} fps, p95 frame ${frames.p95.toFixed(1)} ms`);
    // headless Chromium paints and composites in software (no GPU), which caps this below a real
    // browser; the app's own script during the drag is a few ms per second (profiled for M12)
    expect(openMs).toBeLessThan(8000);
    expect(frames.fps).toBeGreaterThan(40);
  });
});
