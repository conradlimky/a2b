/** Test helper (unit and e2e): builds EXIF segments for `readExif`. Not used by the app. */
export interface ExifOpts {
  le: boolean;
  stamp?: string;
  lat?: [number, number, number, "N" | "S"];
  lng?: [number, number, number, "E" | "W"];
}

/** An EXIF APP1 segment (marker included): IFD0 → Exif IFD (DateTimeOriginal) and GPS IFD. */
export function exifSegment(opts: ExifOpts): number[] {
  const { le } = opts;
  const t: number[] = []; // TIFF bytes
  const u16 = (at: number, x: number) => { if (le) { t[at] = x & 255; t[at + 1] = x >> 8; } else { t[at] = x >> 8; t[at + 1] = x & 255; } };
  const u32 = (at: number, x: number) => { const b = [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255]; (le ? b.reverse() : b).forEach((y, k) => (t[at + k] = y)); };
  const entry = (at: number, tag: number, type: number, count: number, value: number) => { u16(at, tag); u16(at + 2, type); u32(at + 4, count); u32(at + 8, value); };
  // header
  t.push(...(le ? [0x49, 0x49] : [0x4d, 0x4d])); u16(2, 42); u32(4, 8);
  // IFD0 at 8: 2 entries (Exif IFD, GPS IFD)
  u16(8, 2); entry(10, 0x8769, 4, 1, 38); entry(22, 0x8825, 4, 1, 100); u32(34, 0);
  // Exif IFD at 38: DateTimeOriginal → 200
  u16(38, 1); entry(40, 0x9003, 2, 20, 200); u32(52, 0);
  // GPS IFD at 100: refs inline, lat → 300, lng → 330
  u16(100, 4);
  entry(102, 1, 2, 2, 0); entry(114, 2, 5, 3, 300); entry(126, 3, 2, 2, 0); entry(138, 4, 5, 3, 330); u32(150, 0);
  t[110] = (opts.lat?.[3] ?? "N").charCodeAt(0); t[111] = 0; t[112] = 0; t[113] = 0;
  t[134] = (opts.lng?.[3] ?? "E").charCodeAt(0); t[135] = 0; t[136] = 0; t[137] = 0;
  const stamp = opts.stamp ?? "";
  for (let k = 0; k < 20; k++) t[200 + k] = k < stamp.length ? stamp.charCodeAt(k) : 0;
  const rat = (at: number, xs: number[]) => xs.forEach((x, k) => { u32(at + k * 8, Math.round(x * 100)); u32(at + k * 8 + 4, 100); });
  rat(300, (opts.lat ?? [0, 0, 0]).slice(0, 3) as number[]);
  rat(330, (opts.lng ?? [0, 0, 0]).slice(0, 3) as number[]);
  for (let k = 0; k < t.length; k++) t[k] ??= 0;
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...t];
  return [0xff, 0xe1, (app1.length + 2) >> 8, (app1.length + 2) & 255, ...app1];
}

/** A tiny JPEG header: SOI, the EXIF segment, then start of scan. */
export const jpegWithExif = (opts: ExifOpts): ArrayBuffer => new Uint8Array([0xff, 0xd8, ...exifSegment(opts), 0xff, 0xda, 0, 2]).buffer;

/** Put an EXIF segment into a real JPEG, right after its start-of-image marker. */
export const addExif = (jpeg: Uint8Array, opts: ExifOpts): Uint8Array => new Uint8Array([...jpeg.subarray(0, 2), ...exifSegment(opts), ...jpeg.subarray(2)]);


