import { expect } from "@playwright/test";
import { JAPAN, signIn, test } from "./helpers";

test("packs things into compartments, names one, and it's all there after a reload", async ({ page }) => {
  await signIn(page, "Maya", JAPAN);
  await page.getByRole("tab", { name: "Packing" }).click();
  const pane = page.getByRole("region", { name: "Packed suitcase" });
  // straight into a compartment
  await pane.locator('[data-slot="A"]').click();
  const cube = page.locator('[data-compartment="A"]');
  await cube.getByLabel("Add to Cube A").fill("3 T-shirts");
  await page.keyboard.press("Enter");
  await expect(cube.getByRole("listitem")).toContainText("T-shirts");
  await expect(cube.locator("[data-qty]")).toHaveText("3");
  await cube.getByLabel("Name of this compartment").fill("Tops");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Tops" })).toBeVisible(); // the list calls it that too
  await cube.getByRole("button", { name: "Close" }).click();

  // through the list: added, counted, then given a place
  await page.getByLabel("Add something to pack").fill("Umbrella");
  await page.keyboard.press("Enter");
  const row = page.locator('[data-pack="Umbrella"]');
  await row.getByRole("button", { name: "One more Umbrella" }).click();
  await row.getByLabel("Where Umbrella is packed").selectOption("Lid pocket");
  await expect(pane.locator('[data-slot="pocket"]')).toContainText("2");

  await page.reload();
  await page.getByRole("tab", { name: "Packing" }).click();
  await expect(pane.locator('[data-slot="A"]')).toContainText("Tops");
  await expect(pane.locator('[data-slot="A"]')).toContainText("T-shirts");
  await expect(page.locator('[data-slot-list="pocket"]')).toContainText("Umbrella");
});

test("a trip with no packing list starts one with the first thing", async ({ page }) => {
  await signIn(page, "You", "/");
  await page.getByRole("link", { name: /Winter by the Han/ }).click();
  await page.getByRole("button", { name: "Packing" }).click();
  await page.getByLabel("Add something to pack").fill("Down jacket");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-packed]")).toHaveText("0 of 1 packed");
});

test("viewers see the packed case but can't change it", async ({ page }) => {
  await signIn(page, "Priya", JAPAN);
  await page.getByRole("tab", { name: "Packing" }).click();
  await expect(page.locator("[data-packed]")).toBeVisible();
  await expect(page.getByLabel("Add something to pack")).toHaveCount(0);
  await expect(page.locator("[data-packing] select")).toHaveCount(0);
});

test("things in a compartment are dragged into your own order, each on one line", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  await signIn(page, "Maya", JAPAN);
  await page.getByRole("tab", { name: "Packing" }).click();
  for (const x of ["Socks", "Scarf", "Hat"]) {
    await page.getByLabel("Add something to pack").fill(x);
    await page.keyboard.press("Enter");
  }
  const rows = page.locator("li[data-pack]");
  const names = () => rows.evaluateAll((l) => l.map((x) => x.getAttribute("data-pack")));
  await expect.poll(async () => (await names()).filter((x) => ["Socks", "Scarf", "Hat"].includes(x!))).toEqual(["Socks", "Scarf", "Hat"]);
  const socks = page.locator('[data-pack="Socks"]');
  expect((await socks.boundingBox())!.height).toBeLessThan(70);
  const grip = (await socks.getByRole("button", { name: "Drag Socks" }).boundingBox())!;
  const to = (await page.locator('[data-pack="Hat"]').boundingBox())!;
  await page.mouse.move(grip.x + 8, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + 10, to.y + to.height * 0.7, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => (await names()).filter((x) => ["Socks", "Scarf", "Hat"].includes(x!))).toEqual(["Scarf", "Hat", "Socks"]);
});
