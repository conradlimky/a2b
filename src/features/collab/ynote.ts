/**
 * Shared plain-text notes on Yjs. Text area edits become minimal Y.Text changes; remote changes
 * keep the local cursor in place. Plain text saved before Yjs is turned into Yjs state with a
 * fixed client id, so every client derives the very same history and nothing doubles.
 */
import * as Y from "yjs";

export const FIELD = "notes";
const SEED_CLIENT = 1;

export const toB64 = (u: Uint8Array) => {
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
export const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Load stored state, or the old plain text, into a doc. */
export function loadInto(doc: Y.Doc, ydoc: string | null, text: string) {
  if (ydoc) Y.applyUpdate(doc, fromB64(ydoc), "remote");
  else if (text) {
    const seed = new Y.Doc();
    seed.clientID = SEED_CLIENT;
    seed.getText(FIELD).insert(0, text);
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(seed), "remote");
  }
}

/** Turn "old → next" (one text area edit) into the smallest delete + insert. */
export function applyEdit(t: Y.Text, next: string, origin: unknown = "local") {
  const old = t.toString();
  if (old === next) return;
  let a = 0;
  while (a < old.length && a < next.length && old[a] === next[a]) a++;
  let b = 0;
  while (b < old.length - a && b < next.length - a && old[old.length - 1 - b] === next[next.length - 1 - b]) b++;
  t.doc!.transact(() => {
    if (old.length - a - b > 0) t.delete(a, old.length - a - b);
    if (next.length - a - b > 0) t.insert(a, next.slice(a, next.length - b));
  }, origin);
}

type Delta = { insert?: unknown; retain?: number; delete?: number }[];

/** Where a cursor at `index` ends up after a remote change. */
export function mapIndex(delta: Delta, index: number): number {
  let pos = 0;
  let out = index;
  for (const op of delta) {
    if (pos > index) break;
    if (op.retain) pos += op.retain;
    else if (op.insert != null) {
      const n = typeof op.insert === "string" ? op.insert.length : 1;
      if (pos < index) out += n;
    } else if (op.delete) {
      out -= Math.max(0, Math.min(op.delete, index - pos));
      pos += op.delete;
    }
  }
  return Math.max(0, out);
}
