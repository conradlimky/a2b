/**
 * Deterministic UUIDs for seed rows, so the in-memory fixtures and supabase/seed.sql agree
 * and re-seeding is idempotent. Four FNV-1a variants → 128 bits, formatted as a v4-shaped UUID.
 */
function fnv1a(s: string, seed: number): number {
  let h = 0x811c9dc5 ^ seed;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function seedUuid(name: string): string {
  const hex = [0x9e3779b9, 0x85ebca6b, 0xc2b2ae35, 0x27d4eb2f]
    .map((s) => fnv1a(name, s).toString(16).padStart(8, "0"))
    .join("");
  const v = hex.split("");
  v[12] = "4";
  v[16] = "89ab"[parseInt(v[16], 16) % 4];
  const h = v.join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
