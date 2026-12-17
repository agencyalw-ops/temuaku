// Indexing audit and SEO regression gate (SEO Indexing Recovery PRD v4.1, FR-01..FR-07, FR-12).
//
//   node scripts/seo/indexing-audit.mjs [--base=https://temuaku.com] [--max=400] [--out=docs/seo] [--gate]
//
// Crawls the public site the way a search engine discovers it: robots.txt, sitemap.xml and every internal <a href>
// on public pages (same host, at most --max URLs, two requests at a time). Each URL is fetched with GET, redirects
// followed by hand (at most 5) so the chain is recorded, and checked against the route policy below: expected
// HTTP status, index/noindex (meta robots in the whole HTML and X-Robots-Tag), canonical and sitemap membership.
//
// Output: <out>/indexing-audit.csv (one row per URL, PRD §4 columns; Search Console columns stay empty because
// Search Console data is not available to this script) and <out>/seo-regression-results.json. With --gate the
// script exits 1 when a P0 check fails, so it can stop a release.
//
// Privacy: links found on customer invitations are not followed, no HTML is stored, query strings with tokens are
// never requested (/api/review/... and anything with "token" are skipped). The user agent says what it is; it is
// a smoke test, not a verified crawler.
import { mkdirSync, writeFileSync } from "node:fs";
import { evaluate, inspect } from "./indexing-policy.mjs";

const args = Object.fromEntries(process.argv.slice(2).map((arg) => { const [k, ...v] = arg.replace(/^--/, "").split("="); return [k, v.join("=") || true]; }));
const base = String(args.base ?? "https://temuaku.com").replace(/\/+$/, "");
const host = new URL(base).host;
const max = Number(args.max ?? 400);
const out = String(args.out ?? "docs/seo");
// A crawler token in the user agent selects the crawler rendering (metadata in <head>, real 404 status) that
// Googlebot receives; the rest names this script.
const userAgent = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html) temuaku-seo-audit";

const skip = (url) => url.host !== host || /^\/(_next|api)\//.test(url.pathname) || /token|signature|sig=/i.test(url.search)
  || /\.(png|jpe?g|webp|avif|gif|svg|ico|css|js|woff2?|txt|xml|json|pdf|mp3)$/i.test(url.pathname);

async function get(url) {
  const chain = [];
  let current = url;
  for (let hop = 0; hop < 6; hop += 1) {
    let response;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        response = await fetch(current, { redirect: "manual", headers: { "User-Agent": userAgent, Accept: "text/html,*/*" }, signal: AbortSignal.timeout(30000) });
        break;
      } catch (error) {
        if (attempt === 2) return { status: 0, error: error.message, chain, finalUrl: current, headers: new Headers(), body: "" };
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }
    if (response.status >= 300 && response.status < 400 && response.headers.get("location")) {
      chain.push(`${response.status} ${current}`);
      current = new URL(response.headers.get("location"), current).toString();
      continue;
    }
    const type = response.headers.get("content-type") ?? "";
    return { status: response.status, chain, finalUrl: current, headers: response.headers, body: type.includes("html") || type.includes("xml") || type.includes("text") ? await response.text() : "" };
  }
  return { status: 0, error: "too many redirects", chain, finalUrl: current, headers: new Headers(), body: "" };
}

const decode = (text) => text.replace(/&amp;/g, "&");

const rows = [];
const findings = [];
const fail = (priority, url, check, detail) => findings.push({ priority, url, check, detail });

// robots.txt and sitemap.xml
const robots = await get(`${base}/robots.txt`);
const robotsText = robots.body;
if (robots.status !== 200) fail("P0", "/robots.txt", "robots-status", robots.status);
if (/^\s*User-agent:\s*\*\s*[\r\n]+\s*Disallow:\s*\/\s*$/im.test(robotsText)) fail("P0", "/robots.txt", "robots-global-disallow", "User-agent * Disallow /");
if (!new RegExp(`Sitemap:\\s*https://${host.replace(/\./g, "\\.")}/sitemap\\.xml`, "i").test(robotsText)) fail("P0", "/robots.txt", "robots-sitemap", "absolute HTTPS sitemap line missing");
const sitemap = await get(`${base}/sitemap.xml`);
if (sitemap.status !== 200 || !/<urlset/.test(sitemap.body)) fail("P0", "/sitemap.xml", "sitemap-status", sitemap.status);
const sitemapUrls = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]));
const inSitemap = new Set(sitemapUrls.map((u) => new URL(u).pathname + new URL(u).search));
if (new Set(sitemapUrls).size !== sitemapUrls.length) fail("P0", "/sitemap.xml", "sitemap-duplicates", sitemapUrls.length - new Set(sitemapUrls).size);

// Crawl
const queue = [{ url: `${base}/`, from: "(seed)" }, ...sitemapUrls.map((url) => ({ url: url.replace(/^https:\/\/[^/]+/, base), from: "sitemap.xml" }))];
const seen = new Set();
const discoveredFrom = new Map();
async function visit({ url, from }) {
  const parsed = new URL(url);
  const key = parsed.pathname + parsed.search;
  const response = await get(parsed.toString());
  const info = inspect(response.body);
  const xRobots = response.headers.get("x-robots-tag") ?? "";
  const { rule, noindex, expectIndex, problems, priority } = evaluate(parsed, { ...response, xRobots }, info, inSitemap);
  for (const problem of problems) fail(priority, key, rule.type, problem);
  rows.push({
    url: base + key, category: noindex ? "noindex" : response.status === 404 ? "not-found" : response.chain.length ? "redirect" : response.status === 200 ? "indexable" : `http-${response.status}`,
    observed_at: new Date().toISOString(), last_crawl: "", route_type: rule.type, expected_indexable: String(expectIndex),
    http_status: response.status, final_url: response.finalUrl, redirect_chain: response.chain.join(" > "),
    robots_txt_allowed: "", meta_robots: info.robots.join(" "), x_robots_tag: xRobots, declared_canonical: info.canonical.join(" "),
    google_selected_canonical: "", sitemap_member: inSitemap.has(key), rendered_content: info.textLength, internal_link_source: from,
    firewall_action: "", root_cause: problems.join("; ") || (noindex ? "intentional: " + rule.type : ""), priority, owner: "", fix_commit: "",
    test_status: problems.length ? "FAIL" : "PASS", gsc_validation_status: "", evidence_path: "",
  });
  // Follow links only from public pages that answered 200 (never from customer invitations or account pages).
  if (response.status !== 200 || ["invitation", "account"].includes(rule.type)) return;
  for (const href of info.links) {
    let next;
    try { next = new URL(href, response.finalUrl); } catch { continue; }
    next.hash = "";
    if (skip(next)) continue;
    const nextKey = next.pathname + next.search;
    if (!discoveredFrom.has(nextKey)) discoveredFrom.set(nextKey, key);
    queue.push({ url: next.toString(), from: key });
  }
}

while (queue.length && seen.size < max) {
  const batch = [];
  while (queue.length && batch.length < 2) {
    const item = queue.shift();
    const parsed = new URL(item.url);
    const key = parsed.pathname + parsed.search;
    if (seen.has(key) || skip(parsed)) continue;
    seen.add(key);
    batch.push(visit(item));
  }
  await Promise.all(batch);
}

// robots.txt rule check for the wildcard group (Allow / or no Disallow for public paths).
for (const row of rows) row.robots_txt_allowed = !/User-agent:\s*\*[\s\S]*?Disallow:\s*\/\s*$/im.test(robotsText.split(/User-agent:\s*(?!\*)/i)[0]);

const columns = "url,category,observed_at,last_crawl,route_type,expected_indexable,http_status,final_url,redirect_chain,robots_txt_allowed,meta_robots,x_robots_tag,declared_canonical,google_selected_canonical,sitemap_member,rendered_content,internal_link_source,firewall_action,root_cause,priority,owner,fix_commit,test_status,gsc_validation_status,evidence_path".split(",");
const csv = (value) => { const text = String(value ?? ""); return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text; };
rows.sort((a, b) => a.route_type.localeCompare(b.route_type) || a.url.localeCompare(b.url));
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/indexing-audit.csv`, [columns.join(","), ...rows.map((row) => columns.map((column) => csv(row[column])).join(","))].join("\n") + "\n");
const count = (fn) => rows.filter(fn).length;
const summary = {
  base, crawledAt: new Date().toISOString(), urls: rows.length, capped: seen.size >= max,
  sitemap: { urls: sitemapUrls.length },
  categories: Object.fromEntries([...new Set(rows.map((r) => r.category))].map((c) => [c, count((r) => r.category === c)])),
  noindexByRoute: Object.fromEntries([...new Set(rows.filter((r) => r.category === "noindex").map((r) => r.route_type))].map((t) => [t, count((r) => r.category === "noindex" && r.route_type === t)])),
  checks: { P0: findings.filter((f) => f.priority === "P0").length, P1: findings.filter((f) => f.priority === "P1").length },
  findings,
  note: "Technical eligibility only. Search Console categories, Google-selected canonical and indexing decisions are external and not measured here.",
};
writeFileSync(`${out}/seo-regression-results.json`, JSON.stringify(summary, null, 2) + "\n");
console.log(JSON.stringify({ ...summary, findings: findings.slice(0, 30) }, null, 1));
if (args.gate && summary.checks.P0 > 0) process.exit(1);
