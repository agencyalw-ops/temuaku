import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  experimental: {
    // Pages visited in the last 2 minutes are reused on back/forward and link navigation instead of being fetched
    // again (default 0s): no loading state and no image remounts when moving between catalog, detail and home.
    // Account data is fetched by client components on mount, so it stays fresh.
    staleTimes: { dynamic: 120 },
  },
  // Site images in public/images change only with a deploy: browsers keep them a day, then refresh in the background.
  headers() {
    return [{
      source: "/images/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
    }];
  },
  // The cart moved into the dashboard, next to the invitations; old links and bookmarks keep working.
  redirects() {
    return [{ source: "/keranjang", destination: "/dashboard?view=cart", permanent: false }];
  },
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
