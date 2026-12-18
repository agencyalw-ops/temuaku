// Route indexing policy and checks shared by the indexing audit and its tests (SEO PRD v4.1 §5, FR-12).
// index: true = must be an indexable 200 with one self canonical in <head> (crawler response) and one <h1>;
// false = must not be indexable (noindex, 404 or auth); "published" = indexable only when the page exists.

export const policy = [
  { type: "home", test: (u) => u.pathname === "/" && !u.search, index: true, sitemap: true },
  { type: "catalog", test: (u) => u.pathname === "/template" && (!u.search || /^\?halaman=\d+$/.test(u.search)), index: true, sitemap: (u) => !u.search },
  { type: "catalog-variant", test: (u) => u.pathname === "/template", index: false, sitemap: false },
  { type: "template-preview", test: (u) => /^\/template\/[^/]+\/(preview|coba)$/.test(u.pathname), index: false, sitemap: false },
  // A published template answers 200 and is in the sitemap; an unknown or removed slug answers 404 (sitemap entries
  // that do not answer 200 are reported below).
  { type: "template-detail", test: (u) => /^\/template\/[^/]+$/.test(u.pathname), index: "published", sitemap: "published" },
  { type: "content", test: (u) => ["/faq", "/tentang", "/wilayah"].includes(u.pathname) && !u.search, index: true, sitemap: true },
  // Privacy policy and terms still hold placeholder copy: noindex on purpose until the owner publishes the real text.
  { type: "legal-placeholder", test: (u) => ["/privasi", "/syarat"].includes(u.pathname), index: false, sitemap: false },
  { type: "local-page", test: (u) => /^\/wilayah\/[^/]+\/[^/]+$/.test(u.pathname), index: "published", sitemap: "published" },
  { type: "account", test: (u) => /^\/(masuk|daftar|lupa-sandi|atur-sandi|checkout|dashboard|keranjang|auth\/|pesanan\/|refund\/|undangan\/|editor\/)/.test(u.pathname + "/"), index: false, sitemap: false },
  { type: "invitation", test: (u) => /^\/[a-z0-9][a-z0-9-]{0,79}$/.test(u.pathname), index: false, sitemap: false },
];

export function classify(url) {
  return policy.find((rule) => rule.test(url)) ?? { type: "unknown", index: null, sitemap: false };
}

const decode = (text) => text.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');

export function inspect(body) {
  const head = body.split("</head>")[0];
  return {
    robots: [...body.matchAll(/<meta[^>]+name="(robots|googlebot)"[^>]*content="([^"]*)"/gi)].map((m) => `${m[1]}:${m[2]}`),
    canonical: [...body.matchAll(/<link[^>]+rel="canonical"[^>]*href="([^"]*)"/gi)].map((m) => decode(m[1])),
    title: decode((/<title[^>]*>([^<]*)<\/title>/i.exec(body) ?? [])[1] ?? ""),
    headCanonical: /rel="canonical"/i.test(head),
    h1: (body.match(/<h1[\s>]/gi) ?? []).length,
    textLength: body.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length,
    links: [...body.matchAll(/<a\s[^>]*href="([^"#][^"]*)"/gi)].map((m) => decode(m[1])),
  };
}

/**
 * Checks one fetched URL against the policy.
 * @param {URL} url requested URL
 * @param {{ status:number, chain:string[], finalUrl:string, xRobots?:string, error?:string }} response
 * @param {ReturnType<typeof inspect>} info
 * @param {Set<string>} sitemapKeys pathname+search of every sitemap entry
 * @returns {{ rule:object, noindex:boolean, expectIndex:boolean|null, problems:string[], priority:""|"P0"|"P1" }}
 */
export function evaluate(url, response, info, sitemapKeys) {
  const rule = classify(url);
  const key = url.pathname + url.search;
  const noindex = info.robots.some((value) => /noindex/i.test(value)) || /noindex/i.test(response.xRobots ?? "");
  const final = new URL(response.finalUrl);
  const finalKey = final.pathname + final.search;
  const expectIndex = rule.index === "published" ? response.status === 200 : rule.index;
  const expectSitemap = typeof rule.sitemap === "function" ? rule.sitemap(url) : rule.sitemap === "published" ? response.status === 200 : rule.sitemap;
  const problems = [];
  if (response.status === 0) problems.push(`fetch failed: ${response.error}`);
  if (response.status >= 500) problems.push(`HTTP ${response.status}`);
  if (expectIndex === true) {
    if (response.status !== 200) problems.push(`eligible page answers ${response.status}`);
    if (noindex) problems.push("eligible page is noindex");
    if (response.status === 200) {
      const self = info.canonical.length === 1 && (() => { const c = new URL(info.canonical[0]); return c.pathname + c.search === finalKey; })();
      if (!self) problems.push(`canonical ${info.canonical.join(" ") || "missing"}`);
      if (info.canonical.length && !info.headCanonical) problems.push("canonical outside <head> for crawler");
      if (info.h1 !== 1) problems.push(`${info.h1} h1`);
    }
  }
  if (expectIndex === false && response.status === 200 && !noindex) problems.push("excluded route is indexable");
  if (sitemapKeys.has(key) && (response.status !== 200 || noindex || response.chain.length)) problems.push("in sitemap but not an indexable 200");
  if (expectSitemap && expectIndex && response.status === 200 && !noindex && !sitemapKeys.has(key)) problems.push("eligible page missing from sitemap");
  if (rule.type === "unknown") problems.push("route not in policy");
  const p0 = /eligible page|excluded route is indexable|in sitemap|HTTP 5|fetch failed|canonical/;
  const priority = problems.some((p) => p0.test(p)) ? "P0" : problems.length ? "P1" : "";
  return { rule, noindex, expectIndex, problems, priority };
}
