import { expect, test, type Page } from "@playwright/test";
import { JAPAN, signIn } from "./helpers";
import { setPageOffline, untilSavedOffline } from "./offline-helpers";

test.use({ serviceWorkers: "allow" });

const day = (page: Page, n: number) => page.locator("section[id^=day-]").nth(n - 1);
const order = (page: Page) => day(page, 2).locator("li[data-item]").evaluateAll((lis) => lis.map((l) => (l as HTMLElement).dataset.item!));

test("a reorder made offline reaches a second person after reconnecting", async ({ page, context }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await signIn(page, "Maya", JAPAN);
  const ken = await context.newPage();
  await ken.setViewportSize({ width: 1400, height: 900 });
  await signIn(ken, "Ken", JAPAN);
  await untilSavedOffline(page, { trip: JAPAN.split("/").pop() });
  const before = await order(page);
  expect(before.length).toBeGreaterThan(2);
  expect(await order(ken)).toEqual(before);

  await setPageOffline(page, true);
  const second = day(page, 2).locator(`li[data-item="${before[1]}"]`);
  await second.getByRole("button", { name: /^More for / }).click();
  await page.getByRole("menuitem", { name: "Move up" }).click();
  const moved = [before[1], before[0], ...before.slice(2)];
  await expect.poll(() => order(page)).toEqual(moved);
  await expect(page.locator("[data-offline]")).toContainText("1 change saved on this device");
  await ken.waitForTimeout(800);
  expect(await order(ken)).toEqual(before);

  await setPageOffline(page, false);
  await expect(page.getByText("Synced 1 change made offline.")).toBeVisible();
  await ken.bringToFront();
  await expect.poll(() => order(ken), { timeout: 5_000 }).toEqual(moved);
});
