/** The 3D scenes on a real graphics chip: they load, answer to clicks, and don't report errors. */
import { expect } from "@playwright/test";
import { signIn, test } from "./helpers";

test("belt to case to section, clicking the things themselves", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await signIn(page, "You", "/");
  await expect(page.locator("[data-belt=ready]")).toBeAttached();
  await page.getByRole("link", { name: /Winter School/ }).click();
  await expect(page.locator("[data-case=open]")).toBeVisible();
  // the wallet lies just above its label
  const label = (await page.getByRole("button", { name: "Budget" }).boundingBox())!;
  await page.mouse.click(label.x + label.width / 2, label.y - 14);
  await expect(page.getByRole("tab", { name: "Budget", exact: true })).toHaveAttribute("aria-selected", "true");
  expect(errors).toEqual([]);
});
