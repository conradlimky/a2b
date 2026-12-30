import { describe, expect, it } from "vitest";
import { directionsFor, mapAppFor } from ".";

describe("map apps (D128)", () => {
  it("picks the app by country, with or without a city pack there", () => {
    expect(mapAppFor("KR")).toBe("kakao");
    expect(["JP", "TW", "US", "CN", null, undefined, "constructor"].map(mapAppFor)).toEqual(Array(7).fill("google"));
  });
  it("each app knows how many points one day link carries", () => {
    expect(directionsFor("google").maxPoints).toBe(11);
    expect(directionsFor("kakao").maxPoints).toBe(5);
    const pts = Array.from({ length: 6 }, (_, k) => ({ name: `p${k}`, lat: 37.5 + k / 100, lng: 127 }));
    expect(directionsFor("kakao").routeUrl(pts, "walk")).toBeNull();
    expect(directionsFor("kakao").routeUrl(pts.slice(0, 5), "walk")).toContain("/link/by/foot/");
    expect(directionsFor("google").routeUrl(pts, "walk")).toContain("waypoints=");
  });
});
