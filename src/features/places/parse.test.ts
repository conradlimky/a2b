import { describe, expect, it } from "vitest";
import { parseCoords, parsePlaceInput } from "./parse";

describe("parseCoords", () => {
  it("reads lat, lng in common forms", () => {
    expect(parseCoords("37.5446, 127.0581")).toEqual({ lat: 37.5446, lng: 127.0581 });
    expect(parseCoords("(35.1587 129.1604)")).toEqual({ lat: 35.1587, lng: 129.1604 });
    expect(parseCoords("-33.8568,151.2153")).toEqual({ lat: -33.8568, lng: 151.2153 });
  });
  it("rejects out-of-range and non-coordinates", () => {
    expect(parseCoords("95, 10")).toBeNull();
    expect(parseCoords("10, 200")).toBeNull();
    expect(parseCoords("0, 0")).toBeNull();
    expect(parseCoords("Cafe Onion")).toBeNull();
    expect(parseCoords("2027, 5")).toBeNull();
  });
});

describe("parsePlaceInput: Google Maps links", () => {
  it("prefers the place pin over the viewport centre and reads the name", () => {
    const r = parsePlaceInput(
      "https://www.google.com/maps/place/Cafe+Onion+Seongsu/@37.5440,127.0570,17z/data=!3m1!4b1!4m6!3m5!1s0x357ca4!8m2!3d37.5446!4d127.0581",
    );
    expect(r).toEqual({ kind: "link", provider: "google", name: "Cafe Onion Seongsu", location: { lat: 37.5446, lng: 127.0581 }, placeId: null });
  });
  it("reads search links with coordinates or text", () => {
    expect(parsePlaceInput("https://www.google.com/maps/search/?api=1&query=35.0975,129.0106")).toMatchObject({ location: { lat: 35.0975, lng: 129.0106 } });
    expect(parsePlaceInput("https://www.google.com/maps/search/?api=1&query=Haeundae%20Beach&query_place_id=ChIJabc")).toMatchObject({
      name: "Haeundae Beach",
      location: null,
      placeId: "ChIJabc",
    });
    expect(parsePlaceInput("https://maps.google.com/?q=37.5796,126.977")).toMatchObject({ location: { lat: 37.5796, lng: 126.977 } });
  });
  it("flags short links that need a redirect lookup", () => {
    expect(parsePlaceInput("https://maps.app.goo.gl/AbC123")).toEqual({ kind: "unresolved", provider: "google", url: "https://maps.app.goo.gl/AbC123" });
  });
});

describe("parsePlaceInput: Kakao Map links", () => {
  it("reads link/map and link/to", () => {
    expect(parsePlaceInput("https://map.kakao.com/link/map/어니언 성수,37.5446,127.0581")).toEqual({
      kind: "link",
      provider: "kakao",
      name: "어니언 성수",
      location: { lat: 37.5446, lng: 127.0581 },
      placeId: null,
    });
    expect(parsePlaceInput("https://map.kakao.com/link/to/%EA%B2%BD%EB%B3%B5%EA%B6%81,37.5796,126.977")).toMatchObject({ name: "경복궁", location: { lat: 37.5796, lng: 126.977 } });
  });
  it("uses the last stop of a directions link", () => {
    expect(parsePlaceInput("https://map.kakao.com/link/by/walk/A,37.55,126.99/B,37.56,127.00")).toMatchObject({ name: "B", location: { lat: 37.56, lng: 127 } });
  });
  it("keeps place ids it can't place yet", () => {
    expect(parsePlaceInput("https://place.map.kakao.com/8221245")).toMatchObject({ provider: "kakao", placeId: "8221245", location: null });
    expect(parsePlaceInput("https://kko.to/xyz")).toMatchObject({ kind: "unresolved", provider: "kakao" });
  });
});

it("ignores plain text and other sites", () => {
  expect(parsePlaceInput("Cafe Onion")).toBeNull();
  expect(parsePlaceInput("https://example.com/maps/place/x")).toBeNull();
});
