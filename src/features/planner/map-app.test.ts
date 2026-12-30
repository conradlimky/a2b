import { describe, expect, it } from "vitest";
import { seoul } from "@/city-packs/seoul.fixture";
import { dayMapApp, mapAppAt } from "./map-app";

const busan = { lat: 35.1796, lng: 129.0756 };
const tokyo = { lat: 35.6812, lng: 139.7671 };
const seoulTrip = { cityPack: "seoul", center: seoul.center, timezone: "Asia/Seoul" };
const busanTrip = { cityPack: null, center: busan, timezone: "Asia/Seoul" };

describe("the map app a link opens in (D127, D128)", () => {
  it("follows where the stop is, not the trip", () => {
    expect(mapAppAt(seoulTrip, seoul.center)).toBe("kakao");
    expect(mapAppAt(seoulTrip, tokyo)).toBe("google");
    expect(mapAppAt({ cityPack: null, center: tokyo, timezone: "Asia/Tokyo" }, seoul.center)).toBe("kakao");
  });
  it("gives Busan Kakao although it has no pack", () => {
    expect(mapAppAt(busanTrip, busan)).toBe("kakao");
    expect(dayMapApp(busanTrip, { city: null }, [{ lat: null, lng: null }, busan])).toBe("kakao");
  });
  it("falls back to the day's city, then the trip's country, for a stop with no place", () => {
    expect(mapAppAt({ cityPack: null, center: tokyo, timezone: "Asia/Tokyo" }, { lat: null, lng: null }, { city: seoul })).toBe("kakao");
    expect(dayMapApp(busanTrip, { city: null }, [])).toBe("kakao");
    expect(mapAppAt({ cityPack: null, center: null, timezone: "Asia/Tokyo" }, null)).toBe("google");
  });
});
