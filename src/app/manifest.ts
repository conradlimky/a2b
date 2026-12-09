import type { MetadataRoute } from "next";
import { serverT } from "@/i18n";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "A2B trip planner",
    short_name: "A2B",
    description: serverT("app.description"),
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0f1230",
    theme_color: "#2a2266",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
