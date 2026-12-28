// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { clock, clockText, DEFAULT_DISPLAY, fmtKm, setDisplay } from "./display";

afterEach(() => setDisplay(DEFAULT_DISPLAY));

describe("distances and times as set in Settings", () => {
  it("24-hour and kilometres unless changed", () => {
    expect([clock(0), clock(930), clockText("08:05"), clockText(null)]).toEqual(["00:00", "15:30", "08:05", ""]);
    expect([fmtKm(420), fmtKm(2300), fmtKm(12400)]).toEqual(["420 m", "2.3 km", "12 km"]);
  });
  it("12-hour clock: midnight and noon are 12", () => {
    setDisplay({ units: "km", timeFormat: "12" });
    expect([clock(0), clock(725), clock(930), clock(1440), clockText("08:05")]).toEqual(["12:00\u00a0am", "12:05\u00a0pm", "3:30\u00a0pm", "12:00\u00a0am", "8:05\u00a0am"]);
  });
  it("miles, and feet for short walks", () => {
    setDisplay({ units: "mi", timeFormat: "24" });
    expect([fmtKm(100), fmtKm(2300), fmtKm(32187)]).toEqual(["350 ft", "1.4 mi", "20 mi"]);
  });
});
