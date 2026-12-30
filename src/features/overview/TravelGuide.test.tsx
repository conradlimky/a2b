// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { TripView } from "@/features/planner/derive";
import { LOCALE, messages } from "@/i18n";
import { GUIDE } from "./guide.fixture";
import { GuideCard, TravelGuide } from "./TravelGuide";

afterEach(cleanup);

const show = (ui: ReactNode) =>
  render(
    <NextIntlClientProvider locale={LOCALE} messages={messages} timeZone="UTC">
      <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
    </NextIntlClientProvider>,
  );
const tripIn = (timezone: string) => ({ bundle: { trip: { cityPack: null, center: null, timezone } }, days: [] }) as unknown as TripView;

describe("Travel guide card", () => {
  it("shows numbers to call, the essentials that are known and apps by what they are for", () => {
    const card = within(show(<GuideCard guides={[GUIDE]} />).getByRole("region", { name: "Travel guide" }));
    expect(card.getByText("Zedland")).toBeTruthy();
    expect(card.getAllByRole("link").filter((a) => a.getAttribute("href")!.startsWith("tel:")).map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Police 110", "tel:110"],
      ["Ambulance, Fire 119", "tel:119"],
      ["Visitor hotline +81 50 3816 2787", "tel:+815038162787"],
    ]);
    expect(card.getAllByRole("term").map((d) => d.textContent)).toEqual(["Entry (Singapore passport)", "Paying", "Water", "SIM", "Plugs", "Driving side", "Transit card", "Tax refund"]);
    expect(card.getByText("Type A, B · 100 V · 50/60 Hz")).toBeTruthy();
    expect(card.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)).toEqual(["Maps", "Taxi", "Weather and safety", "Other"]);
    const hailo = card.getByRole("link", { name: /Hailo/ });
    expect(hailo.getAttribute("href")).toBe("https://example.com/Hailo");
    expect(hailo.textContent).toBe("Hailo ヘイロー Does Hailo");
  });
  it("marks English, foreign card and foreign number only where that is known", () => {
    const { container } = show(<GuideCard guides={[GUIDE]} />);
    const marks = (name: string) => [...container.querySelectorAll("[data-app-group] > ul > li")].find((li) => li.textContent!.startsWith(name))!.querySelectorAll("[data-mark]");
    expect([...marks("Hailo")].map((m) => m.textContent)).toEqual(["English: yes", "Foreign card: no"]);
    expect([...marks("Mapper")].map((m) => m.textContent)).toEqual(["English: yes", "Foreign card: yes", "Foreign number: yes"]);
    expect(marks("Cabby")).toHaveLength(0);
  });
  it("switches between the countries of a trip", () => {
    const other = { ...GUIDE, code: "YY", name: "Wyeland", apps: [], essentials: { ...GUIDE.essentials, emergency: [{ label: "All", number: "999", source: null }] } };
    const { getByRole, queryByText } = show(<GuideCard guides={[GUIDE, other]} />);
    expect(getByRole("radio", { name: "Zedland" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(getByRole("radio", { name: "Wyeland" }));
    expect(getByRole("link", { name: "All 999" }).getAttribute("href")).toBe("tel:999");
    expect(queryByText("Apps")).toBeNull();
  });
  it("is there for a country with a guide and not for one without", async () => {
    const japan = show(<TravelGuide view={tripIn("Asia/Tokyo")} />);
    await waitFor(() => expect(japan.getByRole("region", { name: "Travel guide" }).textContent).toContain("Japan"));
    cleanup();
    const nowhere = show(<TravelGuide view={tripIn("Mars/Olympus")} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(nowhere.container.textContent).toBe("");
  });
});
