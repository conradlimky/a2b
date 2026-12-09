/** Deterministic pseudo-random numbers from a string, so decorations look the same on every render. */
export function seededRandom(seed: string): () => number {
  let s = 0;
  for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  s = (s % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
