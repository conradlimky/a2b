/**
 * Free public servers ask to be used lightly, and block whoever isn't: Photon cut off a browser
 * that sent eight requests at once. A gentle source sends one request at a time with a pause
 * between, leaves the server alone for a while once it refuses, and with `keep` never asks the
 * same thing twice on a device.
 */
export interface GentleSource {
  /** the answer if it's already here */
  peek<T>(url: string): T | undefined;
  /** null = no answer now (offline, refused, resting) */
  ask<T>(url: string): Promise<T | null>;
}

interface Options {
  /** pause between requests */
  gapMs?: number;
  /** how long to leave the server alone after it refuses */
  restMs?: number;
  /** the same after no answer at all (no signal, too slow); `restMs` unless given */
  lostMs?: number;
  /** Cache storage name; also list it in `KEEP` in public/sw.js */
  keep?: string;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function gentleSource({ gapMs = 1100, restMs = 60_000, lostMs = restMs, keep }: Options = {}): GentleSource {
  const ready = new Map<string, unknown>();
  const asking = new Map<string, Promise<unknown>>();
  let turn: Promise<unknown> = Promise.resolve();
  let restUntil = 0;
  const store = () => (!keep || typeof caches === "undefined" ? null : caches.open(keep).catch(() => null));

  async function fetchNow(url: string): Promise<unknown> {
    if (Date.now() < restUntil) return null;
    let rest = lostMs;
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) rest = restMs;
      // 400 is an answer too ("no such route"), just not one to keep
      if (!r.ok && r.status !== 400) throw new Error(String(r.status));
      const copy = r.ok ? r.clone() : null;
      const body: unknown = await r.json();
      if (copy) await (await store())?.put(url, copy).catch(() => {});
      return body;
    } catch {
      restUntil = Date.now() + rest;
      return null;
    }
  }

  async function find(url: string): Promise<unknown> {
    const kept = await (await store())?.match(url).catch(() => undefined);
    if (kept) return kept.json();
    const mine = turn.then(() => fetchNow(url));
    turn = mine.then((got) => (got ? wait(gapMs) : undefined));
    return mine;
  }

  return {
    peek: <T>(url: string) => ready.get(url) as T | undefined,
    ask<T>(url: string) {
      if (ready.has(url)) return Promise.resolve(ready.get(url) as T);
      let p = asking.get(url);
      if (!p) {
        p = find(url)
          .then((a) => (a && ready.set(url, a), a))
          .finally(() => asking.delete(url));
        asking.set(url, p);
      }
      return p as Promise<T | null>;
    },
  };
}
