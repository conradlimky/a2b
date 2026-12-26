import { expect, test as base, type Page } from "@playwright/test";

/** The seed trips have real dates, and a trip under way opens on Today (D85): every test starts two weeks before. */
export const BEFORE_TRIP = new Date("2026-12-10T12:00:00+09:00");
export const test = base.extend({
  page: async ({ page }, run) => {
    await page.clock.setSystemTime(BEFORE_TRIP);
    await run(page);
  },
});

export const SEOUL = "/trips/5b38e009-0b96-47a3-98b2-7a05a96006e7";
export const JAPAN = "/trips/5a368685-8938-4b47-9378-e23925aa85f3";

/** Fixture mode: sign in as a demo user (You, Maya, Ken, Priya) and land on `next`. */
export async function signIn(
  page: Page,
  name: "You" | "Maya" | "Ken" | "Priya",
  next = "/",
) {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByRole("button", { name: new RegExp(`^${name}\\b`) }).click();
  await expect(page).toHaveURL(new RegExp(`${next.replace(/\//g, "\\/")}$`));
}

export async function signOut(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).first().click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
}

export const hexToRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};
