import { expect, type Page } from "@playwright/test";
import { SEOUL, signIn, test } from "./helpers";

/** Seoul time, as an instant for Playwright's clock */
const kst = (date: string, time: string) => new Date(`${date}T${time}:00+09:00`);
const stop = (page: Page, name: string) => page.locator("[data-today-stop]").filter({ hasText: name });

test.describe("Today (M13)", () => {
  test("during the trip: opens on Today, now and next, running late, undo", async ({ page }) => {
    await page.clock.setFixedTime(kst("2026-12-28", "10:00"));
    await signIn(page, "You", SEOUL);
    await expect(page.getByRole("tab", { name: "Today", exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("[data-today-status]")).toHaveText("Day 3 of 17 · 10:00 in Seoul");
    await expect(page.locator("[data-now]")).toContainText("Seoul Forest");
    await expect(page.locator("[data-next]")).toContainText("Class, City University");
    await expect(page.locator("[data-leave-by]")).toContainText(/^Leave by 1[12]:\d\d \(in /);
    await expect(stop(page, "Seoul Forest")).toHaveAttribute("data-today-stop", "now");
    await expect(stop(page, "Cafe Onion Seongsu")).toHaveAttribute("data-today-stop", "done");
    await expect(page.locator("[data-today-stay]")).toContainText("RIVER27, Jayang-dong, night 3 of 16");

    await page.getByRole("button", { name: "+30 min" }).click();
    await expect(page.locator("[data-pushed]")).toHaveText("Moved 1 stop by 30 min. Class, City University keeps its time.");
    await expect(stop(page, "Seoul Forest")).toContainText("10:15–11:15");
    await expect(stop(page, "Class, City University")).toContainText("13:00–17:30");

    await page.getByRole("button", { name: "Undo", exact: true }).first().click();
    await expect(stop(page, "Seoul Forest")).toContainText("09:45–10:45");
  });

  test("the first stop's Leave by counts from the hotel, and Tonight says how to get back", async ({ page }) => {
    await page.clock.setFixedTime(kst("2026-12-28", "07:00"));
    await signIn(page, "You", SEOUL);
    await expect(page.locator("[data-next]")).toContainText("Cafe Onion Seongsu");
    await expect(page.locator("[data-leave-by]")).toHaveText(/^Leave by 0[78]:\d\d \(in /);
    await expect(page.locator("[data-next]").getByRole("link", { name: /^Directions/ })).toHaveAttribute("href", /RIVER27.*Cafe%20Onion/);
    const back = page.locator("[data-way-back]");
    await expect(back).toContainText(/\d+ min (on foot|by public transport) from /);
    await expect(back.getByRole("link")).toHaveAttribute("href", /RIVER27/);
  });

  test("Tonight says when tomorrow starts; a cost added in Today counts towards today's total", async ({ page }) => {
    await page.clock.setFixedTime(kst("2026-12-28", "11:02"));
    await signIn(page, "You", SEOUL);
    await expect(page.locator("[data-tomorrow]")).toHaveText(/^Tomorrow starts at 09:30: Mesh Coffee, Seongsu\. Leave by 09:\d\d\.$/);
    await expect(page.locator("[data-tomorrow-weather]")).toHaveText(/^\S+ to \S+ \(typical\)\.$/);
    const spent = page.locator("[data-today-spent]");
    const before = await spent.locator("[data-spent-total]").textContent();
    await spent.getByRole("button", { name: "Add cost" }).click();
    const form = page.getByRole("dialog");
    await expect(form.getByLabel("Date")).toHaveValue("2026-12-28");
    await form.getByLabel("What was it?").fill("Hotteok");
    await form.getByLabel("Amount", { exact: true }).fill("2,500");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(spent.getByRole("button", { name: "Hotteok" })).toBeVisible();
    await expect(spent.locator("[data-spent-total]")).not.toHaveText(before!);
  });

  test("free time left today offers ideas, and adding one puts it in the day", async ({ page }) => {
    await page.clock.setFixedTime(kst("2026-12-28", "10:47"));
    await signIn(page, "You", SEOUL);
    const free = page.locator("[data-window]:visible");
    await expect(free).toHaveCount(1);
    await expect(free).toContainText("Free 10:50–13:00 (2 h 10 min)");
    await free.getByRole("button", { name: /^Ideas/ }).click();
    const idea = free.locator("[data-gap-idea]").first();
    const name = (await idea.getAttribute("data-gap-idea"))!;
    await idea.getByRole("button", { name: /^Add at 1[12]:/ }).click();
    await expect(stop(page, name)).toBeVisible();
  });

  test("the last day: no free time on the way to the airport or after the flight, and no missing bed", async ({ page }) => {
    await page.clock.setFixedTime(kst("2027-01-11", "06:00"));
    await signIn(page, "You", SEOUL);
    await expect(page.locator("[data-next]")).toContainText("Leave RIVER27 at 07:45");
    await expect(page.locator("[data-leave-by]")).toHaveCount(0);
    await expect(page.locator("[data-window]:visible")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Check-out" })).toBeVisible();
    await expect(page.getByText("No stay booked")).toHaveCount(0);
  });

  test("Been here ticks the stop off in the Journal", async ({ page }) => {
    await page.clock.setFixedTime(kst("2026-12-28", "10:00"));
    await signIn(page, "You", SEOUL);
    const been = page.getByRole("button", { name: "Been here (Cafe Onion Seongsu)" });
    await been.click();
    await expect(been).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("tab", { name: "Journal", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: /Cafe Onion Seongsu/ })).toBeChecked();
  });

  test("just after midnight in Seoul every tab is already on the new day, notes included", async ({ page }) => {
    await page.clock.setFixedTime(kst("2026-12-27", "00:30"));
    await signIn(page, "You", SEOUL);
    await expect(page.locator("[data-today-status]")).toContainText("Day 2 of 17");
    const note = page.locator("[data-today-stop=note]").filter({ hasText: "Buy crampons" });
    await expect(note).toContainText("12:00");
    await note.getByRole("button", { name: /^Done/ }).click();
    await expect(page.locator("[data-today-stop=done]").filter({ hasText: "Buy crampons" })).toBeVisible();
    await page.getByRole("tab", { name: "Journal", exact: true }).click();
    await expect(page.locator("[data-journal-day]")).toHaveAttribute("data-journal-day", "2");
    await page.getByRole("tab", { name: "Conditions", exact: true }).click();
    await expect(page.locator("[data-finding]")).toContainText("Sun 27 Dec");
    await page.getByRole("tab", { name: "Overview", exact: true }).click();
    const tickets = page.locator("[data-ready-kind=tickets]");
    await expect(tickets).toContainText("1 ticket");
    await expect(tickets).not.toContainText("ZZ-8613");
  });

  test("the itinerary and the calendar open on today", async ({ page }) => {
    await page.clock.setFixedTime(kst("2026-12-31", "10:00"));
    await signIn(page, "You", SEOUL);
    await page.getByRole("tab", { name: "Itinerary", exact: true }).click();
    // the days before it are folded away
    const first = page.locator("section[id^=day-]:visible").first();
    await expect(first).toContainText("Day 6");
    await expect(first).toBeInViewport();
    await expect(page.locator('[data-day-chip="6"]:visible')).toBeInViewport();
    await page.getByRole("radio", { name: "Calendar" }).click();
    await expect(page.locator("[data-calendar]").getByText("Day 6", { exact: true })).toBeInViewport();
    await expect(page.locator("[data-calendar]").getByText("Day 1", { exact: true })).not.toBeInViewport();
  });

  test("before the trip: a countdown and a preview of any day, no running late", async ({ page }) => {
    await page.clock.setFixedTime(kst("2026-12-10", "12:00"));
    await signIn(page, "You", SEOUL);
    await expect(page.getByRole("tab", { name: "Itinerary", exact: true })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: "Today", exact: true }).click();
    await expect(page.locator("[data-today-status]")).toContainText("Your trip starts in 16 days.");
    await expect(page.getByText("Preview", { exact: true })).toBeVisible();
    await page.getByLabel("Day", { exact: true }).selectOption({ label: "Day 3 · Mon 28 Dec" });
    await expect(stop(page, "Seoul Forest")).toHaveAttribute("data-today-stop", "later");
    await expect(page.locator("[data-now-next]")).toHaveCount(0);
  });

  test("the row menu shifts a stop and the ones after it, up to the class", async ({ page }) => {
    await page.clock.setFixedTime(kst("2026-12-10", "12:00"));
    await signIn(page, "You", SEOUL);
    const day3 = page.locator("section[id^=day-]:visible").nth(2);
    await day3.getByRole("button", { name: "More for Cafe Onion Seongsu" }).click();
    await page.getByRole("menuitem", { name: "Shift times" }).click();
    await page.getByRole("menuitem", { name: "15 min earlier" }).click();
    await expect(day3.locator("li[data-item]").filter({ hasText: "Cafe Onion Seongsu" })).toContainText("08:15");
    await expect(day3.locator("li[data-item]").filter({ hasText: "Seoul Forest" })).toContainText("09:30");
    await expect(day3.locator("li[data-item]").filter({ hasText: "City University" })).toContainText("13:00");
  });
});
