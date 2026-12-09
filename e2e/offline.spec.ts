import { expect, test } from "@playwright/test";
import { SEOUL, signIn } from "./helpers";
import { untilSavedOffline } from "./offline-helpers";

const TRIP = SEOUL.split("/").pop()!;

test.use({ serviceWorkers: "allow" });

test.describe("offline app", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("installable: manifest with icons, and a service worker", async ({ page, request }) => {
    const m = await (await request.get("/manifest.webmanifest")).json();
    expect(m).toMatchObject({ short_name: "A2B", display: "standalone", start_url: "/" });
    expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect((await request.get("/icons/icon-512.png")).headers()["content-type"]).toBe("image/png");
    await signIn(page, "You");
    await untilSavedOffline(page);
  });

  test("without a connection: the trip reloads from the device, a delete waits and syncs on reconnect", async ({ page, context }) => {
    await signIn(page, "You", SEOUL);
    const cafe = page.getByRole("button", { name: "Cafe Onion Seongsu", exact: true });
    await expect(cafe.first()).toBeVisible();
    const visits = await cafe.count();
    await untilSavedOffline(page, { trip: TRIP });

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Winter School @ Hanyang University" })).toBeVisible();
    const banner = page.locator("[data-offline]");
    await expect(banner).toContainText("You're offline.");

    await cafe.first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Remove from trip" }).click();
    await expect(cafe).toHaveCount(visits - 1);
    await expect(banner).toContainText("1 change saved on this device will sync when you reconnect.");

    // still gone after a reload without a connection (the device copy has the change)
    await page.waitForTimeout(600);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Winter School @ Hanyang University" })).toBeVisible();
    await expect(cafe).toHaveCount(visits - 1);

    await context.setOffline(false);
    await expect(page.getByText("Synced 1 change made offline.")).toBeVisible();
    await expect(banner).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Winter School @ Hanyang University" })).toBeVisible();
    await expect(cafe).toHaveCount(visits - 1);
  });

  test("a page never opened here shows the offline page with the trips on this device", async ({ page, context }) => {
    await signIn(page, "You", SEOUL);
    await untilSavedOffline(page, { trip: TRIP });
    await page.goto("/");
    await expect(page.locator("[data-on-device]")).toHaveCount(1);
    await untilSavedOffline(page, { list: true });
    await context.setOffline(true);
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "This page isn't saved on this device" })).toBeVisible();
    await page.getByRole("link", { name: /Winter School/ }).click();
    await expect(page.getByRole("heading", { name: "Winter School @ Hanyang University" })).toBeVisible();
  });

  test("the addresses list shows each day's stops", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    await page.getByRole("button", { name: "Addresses" }).click();
    const list = page.getByRole("region", { name: "Stops and addresses" });
    await expect(list.locator('[data-address="Cafe Onion Seongsu"]').first()).toContainText(/Seongsu|\d+\.\d{5}/);
  });
});
