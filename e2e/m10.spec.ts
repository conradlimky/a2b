import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { SEOUL, signIn, test } from "./helpers";

const day = (page: Page, n: number) => page.locator("section[id^=day-]").nth(n - 1);
const FRI_1_JAN = 7;

async function exportPanel(page: Page) {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Overview" }).click();
  return page.getByRole("region", { name: "Export and import" });
}
async function downloadText(page: Page, click: () => Promise<void>) {
  const [d] = await Promise.all([page.waitForEvent("download"), click()]);
  return { name: d.suggestedFilename(), body: await readFile((await d.path())!, "utf8") };
}

test.describe("M10 export, import, notifications", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("KML has 17 coloured day folders with Plan B inside; ICS has KST stops in UTC; PDF downloads", async ({ page }) => {
    const panel = await exportPanel(page);
    const kml = await downloadText(page, () => panel.getByRole("button", { name: "Map file (KML)" }).click());
    expect(kml.name).toBe("winter-by-the-han-river.kml");
    const folders = await page.evaluate((xml) => {
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      const top = [...doc.querySelectorAll("Document > Folder")];
      return {
        count: top.length,
        styles: doc.querySelectorAll("Document > Style IconStyle color").length,
        planB: top.filter((f) => f.querySelector(":scope > Folder > name")?.textContent?.startsWith("Plan B")).length,
      };
    }, kml.body);
    expect(folders).toEqual({ count: 17, styles: 17, planB: expect.any(Number) });
    expect(folders.planB).toBeGreaterThan(0);

    const ics = await downloadText(page, () => panel.getByRole("button", { name: "Calendar (ICS)" }).click());
    expect(ics.body).toContain("BEGIN:VCALENDAR");
    // 08:00 on Sat 9 Jan in Seoul is 23:00 UTC on the 8th
    expect(ics.body).toMatch(/DTSTART:20270108T230000Z\r\nDTEND:20270108T233000Z\r\nSUMMARY:1\. Breakfast near RIVER27/);

    const [pdf] = await Promise.all([page.waitForEvent("download"), panel.getByRole("button", { name: "PDF" }).click()]);
    expect(pdf.suggestedFilename()).toBe("winter-by-the-han-river.pdf");
    expect((await readFile((await pdf.path())!)).subarray(0, 5).toString()).toBe("%PDF-");
  });

  test("each day links to its whole route; print shows the plan without the map", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    const links = day(page, FRI_1_JAN).locator("[data-day-route]");
    await expect(links.locator("[data-route-link=google]")).toHaveCount(1);
    await expect(links.locator("[data-route-link=kakao]")).toHaveCount(2);
    expect(await links.locator("[data-route-link=google]").getAttribute("href")).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&/);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("[data-pane=map]")).toBeHidden();
    await expect(page.locator("[data-print-header]")).toBeVisible();
    await expect(day(page, FRI_1_JAN)).toBeVisible();
    await expect(links).toBeHidden();
  });

  test("importing names previews a diff; accepting adds the stops (and Undo takes them back)", async ({ page }) => {
    await signIn(page, "You", SEOUL);
    const palace = day(page, FRI_1_JAN).getByRole("button", { name: "Gyeongbokgung Palace", exact: true });
    const museum = day(page, FRI_1_JAN).getByRole("button", { name: "National Museum of Korea", exact: true });
    // Fri 1 Jan already visits the palace (14:00) and not the museum
    const [p0, m0] = [1, 0];
    await expect(palace).toHaveCount(p0);
    await expect(museum).toHaveCount(m0);
    await page.getByRole("tab", { name: "Overview" }).click();
    const panel = page.getByRole("region", { name: "Export and import" });
    await panel.getByRole("button", { name: "Import places" }).click();
    const dialog = page.locator("[data-import]");
    await dialog.getByLabel("Places, CSV or KML").fill("- Gyeongbokgung\n2. National Museum of Korea\nZzzz Nowhere Qqq");
    await expect(dialog.locator("[data-import-found]")).toHaveText("Names: 3 rows");
    await dialog.getByLabel("Add to").selectOption({ label: "Day 7 · Fri 1 Jan" });
    await dialog.getByRole("button", { name: "Preview" }).click();
    const proposal = dialog.locator("[data-proposal=open]");
    // the palace is already on that day, so it's skipped (D90)
    await expect(proposal.locator("[data-change=add]")).toHaveCount(1);
    await expect(proposal).toContainText("Skipped Gyeongbokgung Palace: it's already on Day 7.");
    await expect(proposal).toContainText("Couldn't find “Zzzz Nowhere Qqq” on the map.");
    await proposal.getByRole("button", { name: "Accept" }).click();
    await expect(page.getByText("Imported 1 stop").first()).toBeVisible();
    await page.getByRole("tab", { name: "Itinerary" }).click();
    await expect(palace).toHaveCount(p0);
    await expect(museum).toHaveCount(m0 + 1);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(palace).toHaveCount(p0);
    await expect(museum).toHaveCount(m0);
  });

  test("importing a CSV file puts rows on their own days", async ({ page }) => {
    const panel = await exportPanel(page);
    await panel.getByRole("button", { name: "Import places" }).click();
    const dialog = page.locator("[data-import]");
    await dialog.locator("input[type=file]").setInputFiles({
      name: "places.csv",
      mimeType: "text/csv",
      buffer: Buffer.from('name,day,time,lat,lng\n"Cafe, by the river",3,10:30,37.52,126.93\nNational Museum of Korea,4,,,\n'),
    });
    await expect(dialog.locator("[data-import-found]")).toHaveText("CSV: 2 rows");
    await dialog.getByRole("button", { name: "Preview" }).click();
    await expect(dialog.locator("[data-diff-day]")).toHaveCount(2);
    await expect(dialog.locator("[data-change=add]")).toHaveCount(2);
  });

  test("an import that finds nothing has nothing to accept", async ({ page }) => {
    const panel = await exportPanel(page);
    await panel.getByRole("button", { name: "Import places" }).click();
    const dialog = page.locator("[data-import]");
    await dialog.getByRole("textbox").fill("zzqx nowhere");
    await dialog.getByRole("button", { name: "Preview" }).click();
    await expect(dialog.getByText("Couldn't find “zzqx nowhere” on the map.")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Accept" })).toHaveCount(0);
  });

  test("the day before, the bell says the trip starts tomorrow; settings keep per-kind choices", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-25T10:00:00+09:00"));
    await signIn(page, "You", SEOUL);
    await page.getByRole("button", { name: "Notifications, 1 unread" }).click();
    const n = page.locator("[data-notification=trip_soon]");
    await expect(n).toContainText("Winter by the Han River starts tomorrow");
    await expect(n).toContainText("Sat 26 Dec · Day 1: 3 stops · first Incheon Airport Terminal 1 at 17:25");
    await page.getByRole("link", { name: "Notification settings" }).click();
    await expect(page).toHaveURL(/\/settings#notifications$/);
    const box = page.getByLabel("New comments on your trips: Email");
    await expect(box).not.toBeChecked();
    await box.check();
    await page.reload();
    await expect(page.getByLabel("New comments on your trips: Email")).toBeChecked();
    await expect(page.getByLabel("A trip starts tomorrow (digest): In A2B")).toBeChecked();
    // push (M21): its own column, on by default where email is; the demo explains it has no server
    await expect(page.getByLabel("Someone mentions you: Push")).toBeChecked();
    const push = page.getByLabel("New comments on your trips: Push");
    await expect(push).not.toBeChecked();
    await push.check();
    await page.reload();
    await expect(page.getByLabel("New comments on your trips: Push")).toBeChecked();
    await expect(page.locator("[data-push-device]")).toHaveAttribute("data-push-device", "notConfigured");
    await expect(page.locator("[data-push-device]")).toContainText("The demo has no server to send from.");
  });

  test("the digest, cron and push endpoints refuse until they are set up", async ({ request }) => {
    expect((await request.post("/api/digest")).status()).toBe(503);
    expect((await request.get("/api/digest")).status()).toBe(503);
    expect((await request.post("/api/push", { data: {} })).status()).toBe(503);
  });
});
