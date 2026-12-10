import { expect, test } from "@playwright/test";
import { SEOUL, signIn } from "./helpers";

test.describe("Fill the gap (M15)", () => {
  test("Day 3's free window offers ideas that fit, and adding one puts it in the gap with its time", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    const day3 = page.locator("section[id^=day-]:visible").nth(2);
    const free = day3.locator("[data-free-time] [data-window]");
    await expect(free).toHaveCount(1);
    await expect(free).toContainText("Free 10:45–13:00 (2 h 15 min)");
    await free.getByRole("button", { name: /^Ideas/ }).click();
    const idea = free.locator("[data-gap-idea]").first();
    await expect(idea).toBeVisible();
    const name = (await idea.getAttribute("data-gap-idea"))!;
    const add = idea.getByRole("button", { name: /^Add at \d\d:\d\d/ });
    const time = (await add.textContent())!.match(/\d\d:\d\d/)![0];
    expect(time >= "10:45" && time < "13:00").toBe(true);
    await add.click();
    await expect(page.getByText(`Added ${name} at ${time}.`)).toBeVisible();

    const rows = day3.locator("li[data-item]");
    const names = await rows.allTextContents();
    const at = names.findIndex((x) => x.includes(name));
    expect(names[at - 1]).toContain("Seoul Forest");
    expect(names[at + 1]).toContain("Class, Hanyang University");
    await expect(rows.nth(at)).toContainText(time);
  });

  test("viewers don't get free-time ideas", async ({ page }) => {
    await signIn(page, "Priya", "/trips/5a368685-8938-4b47-9378-e23925aa85f3");
    await expect(page.locator("section[id^=day-]:visible").first()).toBeVisible();
    await expect(page.locator("[data-free-time]")).toHaveCount(0);
  });
});
