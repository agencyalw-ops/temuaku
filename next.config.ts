import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Crawlers listed here get the page metadata (title, canonical, robots) in <head> before the body streams, and a
  // real 404 status for unknown templates. Next's default list (HTML-limited bots) plus Googlebot and the AI search
  // crawlers; ordinary browsers keep streamed metadata.
  htmlLimitedBots: /[\w-]+-Google|Google-[\w-]+|Googlebot|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight|OAI-SearchBot|ChatGPT-User|PerplexityBot|Claude-SearchBot|Claude-User/i,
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
  // Published invitations live at temuaku.com/{slug} and are rendered by the backend. Fallback rewrites only apply
  // when no page of this site matches, so every site route (and its 404) keeps working; the backend answers unknown
  // slugs with its own noindex "invitation unavailable" page. Review links of WhatsApp orders sent to customers
  // (/api/review/{token}) are proxied the same way, so customers only ever see temuaku.com.
  async rewrites() {
    const backend = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
    if (!/^https?:\/\//.test(backend)) return [];
    return { beforeFiles: [], afterFiles: [], fallback: [
      { source: "/:slug([a-z0-9][a-z0-9-]{0,79})", destination: backend + "/:slug" },
      { source: "/api/review/:token([A-Za-z0-9._~-]{1,600})", destination: backend + "/api/review/:token" },
    ] };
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
