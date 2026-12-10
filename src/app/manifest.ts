import type { MetadataRoute } from "next";
import { APP_NAME, APP_SHORT, APP_DESCRIPTION } from "@/lib/constants";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_SHORT,
    description: APP_DESCRIPTION,
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F8F5EC",
    theme_color: "#2C5F4F",
    // Deliberately no `orientation`: forcing "portrait" also locks
    // desktop-installed windows upright; let the OS decide.
    categories: ["education"],
    icons: [
      { src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      // All generated from the favicon's mark by scripts/gen-icons.mjs.
      // "any" keeps the rounded tile; "maskable" is full bleed with the mark
      // inside the safe zone, so Android can cut any shape without exposing
      // transparent corners.
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
