import { generateKeyBetween, generateNKeysBetween } from "fractional-indexing";

/**
 * Fractional ordering: string sort keys that allow inserting between any two neighbours
 * without renumbering. Keys compare with plain `<` (byte order), never localeCompare.
 */
export type SortKey = string;

export const keyBetween = (before: SortKey | null, after: SortKey | null): SortKey =>
  generateKeyBetween(before, after);

export const keysBetween = (before: SortKey | null, after: SortKey | null, n: number): SortKey[] =>
  generateNKeysBetween(before, after, n);

/** n keys for a fresh, ordered list. */
export const initialKeys = (n: number): SortKey[] => generateNKeysBetween(null, null, n);

export const compareKeys = (a: SortKey, b: SortKey) => (a < b ? -1 : a > b ? 1 : 0);

export const bySortKey = <T extends { sortKey: SortKey }>(xs: readonly T[]): T[] =>
  [...xs].sort((a, b) => compareKeys(a.sortKey, b.sortKey));

/** Key for moving an item to `toIndex` in an already-sorted list that does not contain it. */
export function keyForIndex<T extends { sortKey: SortKey }>(sorted: readonly T[], toIndex: number): SortKey {
  const i = Math.max(0, Math.min(sorted.length, toIndex));
  return keyBetween(sorted[i - 1]?.sortKey ?? null, sorted[i]?.sortKey ?? null);
}

/**
 * Two clients inserting at the same spot can produce the same key. If `key` already exists in
 * `sorted`, return a key strictly between it and its successor instead (the DB's unique index
 * per container rejects the duplicate, and the client retries with this).
 */
export function deduplicateKey<T extends { sortKey: SortKey }>(sorted: readonly T[], key: SortKey): SortKey {
  const i = sorted.findIndex((x) => x.sortKey === key);
  if (i < 0) return key;
  return keyBetween(key, sorted[i + 1]?.sortKey ?? null);
}
