import { expect } from "@playwright/test";
import { signIn, test } from "./helpers";

for (const [width, height] of [[1200, 700], [390, 760]] as const)
  test(`a long page doesn't squeeze its header (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await signIn(page, "Maya", "/settings");
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeInViewport({ ratio: 1 });
  });
