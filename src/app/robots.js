import { indexable, siteUrl } from "@/lib/seo";

// robots.txt (SEO PRD P0). Search crawlers, OAI-SearchBot (ChatGPT search) included, may crawl the whole site: the
// account, payment and editor pages answer with noindex, which crawlers must be able to read, and they hold no
// data without a sign-in. GPTBot (model training) is refused by the owner's decision. Previews: nothing.
export default function robots() {
  if (!indexable) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [
      { userAgent: "*", allow: "/" },
      { userAgent: "GPTBot", disallow: "/" },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
