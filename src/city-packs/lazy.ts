/**
 * Loads each thing once (D124): answers are kept, calls made while one is on its way share it, and
 * a load that fails answers null and is tried again the next time someone asks.
 */
export function lazyCache<T>(load: (id: string) => Promise<T | null>) {
  const loaded = new Map<string, T>();
  const loading = new Map<string, Promise<T | null>>();
  return {
    /** what has arrived so far; never waits */
    get: (id: string | null | undefined): T | null => (id ? loaded.get(id) ?? null : null),
    load(id: string | null | undefined): Promise<T | null> {
      if (!id) return Promise.resolve(null);
      const have = loaded.get(id);
      if (have) return Promise.resolve(have);
      let p = loading.get(id);
      if (!p) {
        p = Promise.resolve()
          .then(() => load(id))
          .then((v) => {
            if (v) loaded.set(id, v);
            return v;
          })
          .catch(() => null)
          .finally(() => loading.delete(id));
        loading.set(id, p);
      }
      return p;
    },
  };
}
