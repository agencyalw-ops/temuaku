// Region registry helpers for /wilayah, the local pages, the sitemap and the catalog search (SEO PRD V3.1 §4, §7).
// Plain ESM with relative imports so the dataset scripts and node --test can use it too.
import registry from "../data/wilayah.json" with { type: "json" };
import { localPages, publishable } from "../content/wilayah/pages.mjs";

export { registry };

const regencies = new Map(registry.provinces.flatMap((province) => province.regencies.map((regency) => [regency.code, { ...regency, province }])));

export function findRegency(code) {
  return regencies.get(String(code)) ?? null;
}

export function localPagePath(page) {
  const regency = findRegency(page.regencyCode);
  if (!regency) throw new Error(`local page points at unknown regency ${page.regencyCode}`);
  return `/wilayah/${regency.province.slug}/${regency.slug}`;
}

// Pages a visitor can open: published ones, plus drafts while developing locally (never in a production build).
export function visibleLocalPages({ includeDrafts = process.env.NODE_ENV === "development" } = {}) {
  return localPages
    .filter((page) => page.status !== "ARCHIVED" && (publishable(page) || includeDrafts))
    .map((page) => ({ ...page, path: localPagePath(page), regency: findRegency(page.regencyCode), live: publishable(page) }));
}

export function findLocalPage(provinceSlug, regencySlug, options) {
  return visibleLocalPages(options).find((page) => page.regency.province.slug === provinceSlug && page.regency.slug === regencySlug) ?? null;
}
