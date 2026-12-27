/** Decode Google's encoded polyline (5 decimals) into [lat, lng] pairs. */
export function decodePolyline(s: string): [number, number][] {
  const out: [number, number][] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let shift = 0;
    let value = 0;
    let b: number;
    do {
      b = s.charCodeAt(i++) - 63;
      value |= (b & 31) << shift;
      shift += 5;
    } while (b >= 32);
    return value & 1 ? ~(value >> 1) : value >> 1;
  };
  while (i < s.length) {
    lat += next();
    lng += next();
    out.push([lat / 1e5, lng / 1e5]);
  }
  return out;
}
