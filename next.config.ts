import type { NextConfig } from "next";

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
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
