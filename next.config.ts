import type { NextConfig } from "next";

// GitHub Pages serves the site from https://jeasp.github.io/ai-radar/, so CI builds
// with PAGES_BASE_PATH=/ai-radar. Unset (local dev, plain builds) means the root.
const basePath = (process.env.PAGES_BASE_PATH ?? "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // Fully static site: `next build` writes plain HTML/CSS/JS to out/.
  output: "export",
  basePath,
  // No image optimizer on a static host. (The app uses no next/image today; this
  // keeps a future one from breaking the export.)
  images: { unoptimized: true },
  // cacheComponents (and partialPrefetching, which requires it) are off: Cache
  // Components implies PPR, and next build refuses PPR with output: "export"
  // ("Invariant: PPR cannot be enabled in export mode"). The page has no
  // request-time data, so nothing is lost on a static host.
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
