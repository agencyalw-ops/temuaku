import { connection } from "next/server";
import { getTemplates } from "@/lib/catalog";
import { absoluteUrl } from "@/lib/seo";
import { visibleLocalPages } from "@/lib/wilayah.mjs";

// sitemap.xml (SEO PRD P0): the public pages and every published template, nothing private (no account pages, no
// customer invitations). Built per request from the catalog cache (a few minutes), so a template published or
// removed in the admin appears or disappears without a redeploy. If the catalog is unreachable this fails with an
// error status instead of serving a sitemap without templates.
const pageSize = 50;
const maxPages = 20;

async function publishedTemplates() {
  const templates = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const { data, meta } = await getTemplates({ page, limit: pageSize, sort: "newest" });
    templates.push(...data);
    if (data.length < pageSize || templates.length >= meta.total) break;
  }
  return templates;
}

export default async function sitemap() {
  await connection();
  const templates = await publishedTemplates();
  const latest = templates.reduce((max, item) => (item.publishedAt && item.publishedAt > max ? item.publishedAt : max), "");
  return [
    { url: absoluteUrl("/"), ...(latest && { lastModified: latest }) },
    { url: absoluteUrl("/template"), ...(latest && { lastModified: latest }) },
    { url: absoluteUrl("/tentang") },
    { url: absoluteUrl("/faq") },
    { url: absoluteUrl("/wilayah") },
    // Local pages that passed review only (drafts are 404 in production).
    ...visibleLocalPages({ includeDrafts: false }).map((page) => ({ url: absoluteUrl(page.path), ...(page.reviewedAt && { lastModified: page.reviewedAt }) })),
    ...templates.map((item) => ({
      url: absoluteUrl(`/template/${item.slug}`),
      ...(item.publishedAt && { lastModified: item.publishedAt }),
      ...(item.thumbnailUrl && { images: [item.thumbnailUrl] }),
    })),
  ];
}
