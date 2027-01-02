import { postOwn } from "../own-api";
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
  read: (url) => postOwn<Preview>("/api/preview", { url }),
};
