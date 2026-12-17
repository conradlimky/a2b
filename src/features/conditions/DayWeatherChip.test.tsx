// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCALE, messages } from "@/i18n";
import type { DailyWeather } from "@/providers/weather";
import { DayWeatherChip } from "./DayWeatherChip";

let daily: DailyWeather | null = null;
vi.mock("./trip-weather", () => ({ useDayWeather: () => ({ daily }) }));
afterEach(cleanup);

type View = Parameters<typeof DayWeatherChip>[0]["view"];
const view = { day: { id: "d1" }, normal: { hi: 4, lo: -3, source: "KMA" }, snowChance: 0.21 } as View;
const show = (v: View) =>
  render(
    <NextIntlClientProvider locale={LOCALE} messages={messages} timeZone="UTC">
      <DayWeatherChip view={v} />
    </NextIntlClientProvider>,
  ).container.textContent;

describe("DayWeatherChip", () => {
  it("shows the live forecast when there is one, else typical weather", () => {
    const live: DailyWeather = { date: "2026-12-26", hi: 6.2, lo: -10, precipChance: 0.1, snowCm: 0, basis: "forecast", source: "Open-Meteo" };
    daily = live;
    expect(show(view)).toBe("−10° / 6°Chance of rain or snow: 10%forecast");
    cleanup();
    expect(show({ ...view, normal: null, snowChance: null })).toContain("forecast"); // a place with no city data
    cleanup();
    daily = { ...live, basis: "normal" };
    expect(show(view)).toBe("−3° / 4°❄ 21%typical");
    cleanup();
    daily = null;
    expect(show({ ...view, normal: null, snowChance: null })).toBe("");
  });
});
