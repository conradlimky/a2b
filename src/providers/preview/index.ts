import type { Preview, PreviewProvider } from "./types";
export type { Preview, PreviewProvider } from "./types";

/** "shop.example" has a preview, every other shop refuses */
export const mockPreview: PreviewProvider = {
  id: "mock",
  read: async (url) => (new URL(url).hostname === "shop.example" ? { title: "2 Pack Santal Cream, 3000", image: null } : null),
};

/** read by our own server (`/api/preview`): a browser may not open another site's page */
export const pagePreview: PreviewProvider = {
  id: "page",
  async read(url) {
    try {
      const { auth } = await import("@/data");
      const token = await auth().accessToken().catch(() => null);
      const r = await fetch("/api/preview", { method: "POST", headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify({ url }), signal: AbortSignal.timeout(12_000) });
      return r.ok ? ((await r.json()) as Preview) : null;
    } catch {
      return null;
    }
  },
};
