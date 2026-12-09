import { expect, type Page } from "@playwright/test";

/** Waits until this page works without a connection: worker active, page + files cached, trip copy saved. */
export async function untilSavedOffline(page: Page, saved: { trip?: string; list?: boolean } = {}) {
  // (page.evaluate awaits the check; waitForFunction would take the pending promise as "truthy")
  const ready = () =>
    page.evaluate(async ({ trip, list }) => {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg?.active || !navigator.serviceWorker.controller) return false;
      if (!(await caches.match(location.pathname))) return false;
      if (!trip && !list) return true;
      const db = await new Promise<IDBDatabase>((res, rej) => {
        const r = indexedDB.open("a2b-offline");
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      try {
        if (!db.objectStoreNames.contains("snapshots")) return false;
        const all = await new Promise<{ tripId: string | null }[]>((res) => {
          const r = db.transaction("snapshots").objectStore("snapshots").getAll();
          r.onsuccess = () => res(r.result);
        });
        return (!trip || all.some((s) => s.tripId === trip)) && (!list || all.some((s) => s.tripId === null));
      } finally {
        db.close();
      }
    }, saved);
  await expect.poll(ready, { timeout: 20_000, intervals: [250] }).toBe(true);
}

/** Cuts (or restores) one page's connection, leaving other pages of the context online. */
export async function setPageOffline(page: Page, offline: boolean) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
}
