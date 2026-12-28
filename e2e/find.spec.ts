import { expect, type Page } from "@playwright/test";
import { JAPAN, SEOUL, signIn, test } from "./helpers";

const box = (page: Page) => page.getByRole("combobox", { name: "Find in this trip" });
const selected = (page: Page) => page.getByRole("tablist").first().getByRole("tab", { selected: true });

test("find: a stop from the keyboard, a packed thing by its bag, and nothing", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Packing" }).click();
  await page.locator('[data-slot="pocket"]').click();
  await page.getByLabel("Add to Lid pocket").fill("Travel adaptor");
  await page.keyboard.press("Enter");
  await page.locator('[data-compartment="pocket"]').getByRole("button", { name: "Close" }).click();

  await page.keyboard.press("Control+k");
  await box(page).fill("everland");
  await expect(page.getByRole("option").first()).toContainText("Everland");
  await page.keyboard.press("Enter");
  await expect(selected(page)).toHaveText("Itinerary");
  await expect(page.locator("[data-item]").filter({ hasText: "Everland" }).first()).toBeInViewport();
  await expect(page.locator("[data-find]")).toHaveCount(0);

  await page.getByRole("button", { name: "Find", exact: true }).click();
  await box(page).fill("lid pocket");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.getByRole("option", { name: /Travel adaptor/ }).click();
  await expect(selected(page)).toHaveText("Packing");
  await expect(page.locator('[data-pack="Travel adaptor"]')).toBeInViewport();

  await page.getByRole("button", { name: "Find", exact: true }).click();
  await box(page).fill("zzzz");
  await expect(page.getByText("Nothing found")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Find", exact: true })).toBeFocused();
});

test("repack: everything comes out at once, goes back with a tick, and Undo brings it all back", async ({ page }) => {
  await signIn(page, "Maya", JAPAN);
  await page.getByRole("tab", { name: "Packing" }).click();
  const count = page.locator("[data-packed]");
  const start = Number((await count.textContent())!.match(/of (\d+)/)![1]);
  await page.locator('[data-slot="A"]').click();
  for (const x of ["Socks", "Scarf"]) {
    await page.getByLabel("Add to Cube A").fill(x);
    await page.keyboard.press("Enter");
  }
  await expect(count).toContainText(`of ${start + 2} packed`);
  const before = await count.textContent();
  await page.locator('[data-compartment="A"]').getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Repack" }).click();
  await expect(count).toHaveText(`0 of ${start + 2} packed`);
  await expect(page.locator('[data-goes-in="A"] [data-pack]')).toHaveCount(2);
  // on a phone each still has its rename and bin
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("button", { name: /^(Rename|Remove|Delete).*Scarf/ })).toHaveCount(2);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("checkbox", { name: "Pack Socks in Cube A" }).click();
  await expect(page.locator('[data-slot-list="A"]')).toContainText("Socks");
  await expect(count).toHaveText(`1 of ${start + 2} packed`);

  await page.locator("[data-sonner-toast]", { hasText: "out" }).getByRole("button", { name: "Undo" }).click();
  await expect(count).toHaveText(before!);
});
