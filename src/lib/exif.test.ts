import { describe, expect, it } from "vitest";
import { readExif } from "./exif";
import { jpegWithExif as jpeg } from "./exif.fixture";

describe("readExif", () => {
  for (const le of [true, false])
    it(`reads the time and GPS (${le ? "little" : "big"}-endian)`, () => {
      const m = readExif(jpeg({ le, stamp: "2026:12:28 10:14:59", lat: [37, 32, 42.0, "N"], lng: [127, 2, 24.0, "E"] }))!;
      expect(m.date).toBe("2026-12-28");
      expect(m.minutes).toBe(614);
      expect(m.lat).toBeCloseTo(37.545, 3);
      expect(m.lng).toBeCloseTo(127.04, 3);
    });
  it("south and west are negative", () => {
    const m = readExif(jpeg({ le: true, stamp: "2027:01:02 08:00:00", lat: [33, 52, 0, "S"], lng: [70, 30, 0, "W"] }))!;
    expect(m.lat).toBeCloseTo(-33.8667, 3);
    expect(m.lng).toBeCloseTo(-70.5, 3);
  });
  it("not a JPEG, or no EXIF: null", () => {
    expect(readExif(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer)).toBeNull();
    expect(readExif(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]).buffer)).toBeNull();
  });
});
