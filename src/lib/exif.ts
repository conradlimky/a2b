/**
 * Minimal EXIF reader for JPEGs (M16, D91): when a photo was taken (camera wall clock) and where
 * (GPS). Reads the original file in the browser only; the resized upload carries no EXIF, so the
 * location never leaves the device. Returns null for anything it can't read.
 */

export interface PhotoMeta {
  /** "YYYY-MM-DD" and minutes after midnight, as the camera's clock said (no zone) */
  date: string | null;
  minutes: number | null;
  lat: number | null;
  lng: number | null;
}

const TAG = { exifIfd: 0x8769, gpsIfd: 0x8825, dateOriginal: 0x9003, dateTime: 0x0132, latRef: 1, lat: 2, lngRef: 3, lng: 4 } as const;

interface Entry {
  type: number;
  count: number;
  /** offset of the value (or of the 4 inline bytes) from the TIFF header */
  at: number;
}

function ifd(v: DataView, tiff: number, off: number, le: boolean): Map<number, Entry> {
  const out = new Map<number, Entry>();
  if (tiff + off + 2 > v.byteLength) return out;
  const n = v.getUint16(tiff + off, le);
  for (let k = 0; k < n; k++) {
    const e = tiff + off + 2 + k * 12;
    if (e + 12 > v.byteLength) break;
    const type = v.getUint16(e + 2, le);
    const count = v.getUint32(e + 4, le);
    const size = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 } as Record<number, number>)[type] ?? 1;
    const at = size * count <= 4 ? e + 8 - tiff : v.getUint32(e + 8, le);
    out.set(v.getUint16(e, le), { type, count, at });
  }
  return out;
}

const ascii = (v: DataView, tiff: number, e: Entry | undefined) => {
  if (!e || e.type !== 2) return null;
  let s = "";
  for (let k = 0; k < e.count && tiff + e.at + k < v.byteLength; k++) {
    const c = v.getUint8(tiff + e.at + k);
    if (!c) break;
    s += String.fromCharCode(c);
  }
  return s;
};

const rationals = (v: DataView, tiff: number, e: Entry | undefined, le: boolean): number[] | null => {
  if (!e || e.type !== 5 || tiff + e.at + e.count * 8 > v.byteLength) return null;
  return Array.from({ length: e.count }, (_, k) => {
    const d = v.getUint32(tiff + e.at + k * 8 + 4, le);
    return d ? v.getUint32(tiff + e.at + k * 8, le) / d : 0;
  });
};

const degrees = (dms: number[] | null, ref: string | null, neg: string) => {
  if (!dms || dms.length < 3) return null;
  const d = dms[0] + dms[1] / 60 + dms[2] / 3600;
  return ref?.toUpperCase().startsWith(neg) ? -d : d;
};

/** Parse EXIF from the first bytes of a JPEG (64 KB is plenty for the APP1 segment). */
export function readExif(buf: ArrayBuffer): PhotoMeta | null {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
  let p = 2;
  while (p + 4 <= v.byteLength) {
    const marker = v.getUint16(p);
    const len = v.getUint16(p + 2);
    if (marker === 0xffe1 && p + 10 <= v.byteLength && v.getUint32(p + 4) === 0x45786966) {
      const tiff = p + 10;
      const le = v.getUint16(tiff) === 0x4949;
      if (v.getUint16(tiff + 2, le) !== 42) return null;
      const ifd0 = ifd(v, tiff, v.getUint32(tiff + 4, le), le);
      const exifAt = ifd0.get(TAG.exifIfd);
      const exif = exifAt ? ifd(v, tiff, v.getUint32(tiff + exifAt.at, le), le) : new Map<number, Entry>();
      const gpsAt = ifd0.get(TAG.gpsIfd);
      const gps = gpsAt ? ifd(v, tiff, v.getUint32(tiff + gpsAt.at, le), le) : new Map<number, Entry>();
      const stamp = ascii(v, tiff, exif.get(TAG.dateOriginal)) ?? ascii(v, tiff, ifd0.get(TAG.dateTime));
      const m = stamp ? /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/.exec(stamp) : null;
      const lat = degrees(rationals(v, tiff, gps.get(TAG.lat), le), ascii(v, tiff, gps.get(TAG.latRef)), "S");
      const lng = degrees(rationals(v, tiff, gps.get(TAG.lng), le), ascii(v, tiff, gps.get(TAG.lngRef)), "W");
      return {
        date: m ? `${m[1]}-${m[2]}-${m[3]}` : null,
        minutes: m ? Number(m[4]) * 60 + Number(m[5]) : null,
        lat: lat != null && Math.abs(lat) <= 90 ? lat : null,
        lng: lng != null && Math.abs(lng) <= 180 ? lng : null,
      };
    }
    if (marker === 0xffda || (marker & 0xff00) !== 0xff00) break; // image data, or not a marker
    p += 2 + len;
  }
  return null;
}
