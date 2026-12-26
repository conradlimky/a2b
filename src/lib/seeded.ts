/** Random numbers from a text: the same text always gives the same ones. */
export function seeded(text: string): () => number {
  let s = 2166136261;
  for (const c of text) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => {
    s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
}
