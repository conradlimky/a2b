import { existsSync } from "node:fs";
import type { NextConfig } from "next";

// Whose Seoul trip a build carries: a made-up one for e2e, the owner's own (git-ignored) on their
// computer, none anywhere else.
const OWN_TRIP = "./private/seoul-trip.json";
const trip = process.env.A2B_SAMPLE_TRIP ? "./src/seed/data/seoul-trip.json" : !process.env.VERCEL && existsSync(OWN_TRIP) ? OWN_TRIP : "./src/seed/data/no-trip.json";

// Whose accounts it carries (D132): the demo ones for e2e, the owner's on their computer, none anywhere else.
const OWN_ACCOUNT = "./private/account.json";
const accounts = process.env.A2B_SAMPLE_TRIP ? "./src/seed/data/accounts.json" : !process.env.VERCEL && existsSync(OWN_ACCOUNT) ? OWN_ACCOUNT : "./src/seed/data/no-accounts.json";

const nextConfig: NextConfig = {
  /* config options here */
  // *.dev.ts routes exist only in `next dev` (the note tool, src/dev)
  pageExtensions: process.env.NODE_ENV === "development" ? ["dev.ts", "tsx", "ts"] : ["tsx", "ts"],
  cacheComponents: true,
  // the service worker must never be cached, or an old one can outlive a deploy
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; connect-src 'self' https://tiles.openfreemap.org" },
        ],
      },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    resolveAlias: { "@/seed/data/seoul-trip.json": trip, "@/seed/data/accounts.json": accounts },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
