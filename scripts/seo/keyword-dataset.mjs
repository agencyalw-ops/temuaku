// Extracts, validates and maps the SEO PRD V3.1 keyword dataset (research data, never published as page text).
//
//   node scripts/seo/keyword-dataset.mjs <Keywords-Part-01.md> <Keywords-Part-02.md> [--out=data/seo]
//
// - Writes wilayah.csv, keyword_seeds.csv and keyword_master.csv (UTF-8, header once) to --out, a git-ignored folder:
//   the ~49 MB dataset stays out of the repository by the owner's decision.
// - Validates every keyword row (7 columns, known cluster / variant / status values, no duplicate keyword +
//   location_key), reconciles each location key with src/data/wilayah.json (official codes) and assigns the one
//   canonical destination per intent (PRD §7). Local rows point to /wilayah until a published local page exists.
// - Checks the catalog search: every typo row must normalise to its intended phrase.
// - Writes docs/seo/keyword-summary.json (counts only, no keyword lists) for the repository.
// Keyword counts are reported separately from page counts: the dataset has no measured search volume.
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { interpretSearch, normalize } from "../../src/lib/search-query.mjs";
import { visibleLocalPages } from "../../src/lib/wilayah.mjs";

const args = process.argv.slice(2);
const inputs = args.filter((arg) => !arg.startsWith("--"));
const out = args.find((arg) => arg.startsWith("--out="))?.slice(6) ?? "data/seo";
if (inputs.length !== 2) {
  console.error("usage: node scripts/seo/keyword-dataset.mjs <Part-01.md> <Part-02.md> [--out=data/seo]");
  process.exit(2);
}
const root = new URL("../../", import.meta.url);
const registry = JSON.parse(readFileSync(new URL("src/data/wilayah.json", root), "utf8"));

const header = "keyword,normalized_keyword,cluster,location_key,variant_type,evidence_status,publication_status";
const clusters = new Set(["Core", "Commercial", "Self-service", "Design", "Feature", "English", "Brand", "Informational", "Typo", "Alias"]);
const variants = new Set(["national", "province", "local", "typo", "alias"]);
const publication = new Set(["review_required", "research_only"]);
// One canonical destination per intent on the routes that exist today (PRD §7: reuse existing routes).
const nationalTarget = {
  Core: "/", Feature: "/", English: "/", Brand: "/",
  Commercial: "/template", Design: "/template",
  "Self-service": "/faq", Informational: "/faq",
};

// Region lookup for the dataset's text keys: "jawa timur|kabupaten|bangkalan", "jawa timur" or an alias "jaksel".
const provinceByName = new Map();
const regencyByKey = new Map();
const regencyByName = new Map();
for (const province of registry.provinces) {
  for (const name of [province.name, ...province.aliases]) provinceByName.set(normalize(name), province);
  for (const regency of province.regencies) {
    regencyByKey.set(`${province.code}|${regency.type.toLowerCase()}|${normalize(regency.shortName)}`, regency);
    for (const name of [regency.name, regency.shortName, ...regency.aliases]) {
      const list = regencyByName.get(normalize(name)) ?? [];
      list.push(regency);
      regencyByName.set(normalize(name), list);
    }
  }
}
function resolveLocation(key) {
  if (!key) return { kind: "national" };
  const parts = key.split("|").map((part) => normalize(part));
  if (parts.length === 3) {
    const province = provinceByName.get(parts[0]);
    const type = parts[1].replace(/ administrasi$/, "");
    const regency = province && regencyByKey.get(`${province.code}|${type}|${parts[2]}`);
    return regency ? { kind: "regency", code: regency.code, slug: regency.slug, province } : { kind: "unknown" };
  }
  if (parts.length === 1) {
    const province = provinceByName.get(parts[0]);
    if (province) return { kind: "province", code: province.code };
    const regencies = regencyByName.get(parts[0]) ?? [];
    if (regencies.length === 1) return { kind: "regency", code: regencies[0].code, slug: regencies[0].slug };
    return { kind: regencies.length ? "ambiguous" : "unknown" };
  }
  return { kind: "unknown" };
}
const published = new Map(visibleLocalPages({ includeDrafts: false }).map((page) => [page.regencyCode, page]));

async function* blocks(file) {
  let name = null;
  let inside = false;
  for await (const line of createInterface({ input: createReadStream(file, "utf8"), crlfDelay: Infinity })) {
    const heading = /^## Dataset: (\S+\.csv)/.exec(line);
    if (heading) name = heading[1];
    if (line.startsWith("```csv")) { inside = true; name ??= "keyword_master.csv"; continue; }
    if (inside && line.startsWith("```")) { inside = false; name = null; continue; }
    if (inside) yield { name, line: line.replace(/^﻿/, "") };
  }
}

mkdirSync(out, { recursive: true });
const outputs = {};
const headers = {};
const stats = {
  rows: 0, uniquePhrases: 0, byVariant: {}, byCluster: {}, byTarget: {},
  locations: { national: 0, province: 0, regency: 0, ambiguous: 0, unknown: 0 },
  regenciesCovered: 0, provincesCovered: 0, duplicates: 0, invalid: 0,
  typoCheck: { rows: 0, mappedToIntended: 0, unresolved: [] },
};
const seen = new Set();
const phrases = new Set();
const regencyCodes = new Set();
const provinceCodes = new Set();
const unknownSamples = new Set();
const bump = (object, key) => { object[key] = (object[key] ?? 0) + 1; };

for (const file of inputs) {
  for await (const { name, line } of blocks(file)) {
    if (!line.trim()) continue;
    outputs[name] ??= [];
    if (!headers[name]) { headers[name] = line; outputs[name].push(line); continue; }
    if (line === headers[name]) continue;
    outputs[name].push(line);
    if (name !== "keyword_master.csv") continue;
    const cells = line.split(",");
    const [keyword, normalizedKeyword, cluster, locationKey, variant, , status] = cells;
    if (cells.length !== 7 || !keyword || !clusters.has(cluster) || !variants.has(variant) || !publication.has(status)) {
      stats.invalid += 1;
      continue;
    }
    const dedupe = `${normalize(keyword)}\u0000${normalize(locationKey)}`;
    if (seen.has(dedupe)) { stats.duplicates += 1; continue; }
    seen.add(dedupe);
    phrases.add(normalize(keyword));
    stats.rows += 1;
    bump(stats.byVariant, variant);
    bump(stats.byCluster, cluster);
    const location = resolveLocation(locationKey);
    stats.locations[location.kind] += 1;
    if (location.kind === "unknown" && unknownSamples.size < 10) unknownSamples.add(locationKey);
    if (location.kind === "regency") regencyCodes.add(location.code);
    if (location.kind === "province") provinceCodes.add(location.code);
    let target;
    if (status === "research_only") target = "(research only)";
    else if (location.kind === "regency") target = published.get(location.code)?.path ?? "/wilayah";
    else if (location.kind === "province" || location.kind === "ambiguous") target = "/wilayah";
    else target = nationalTarget[cluster] ?? "/";
    bump(stats.byTarget, target);

    if (variant === "typo") {
      stats.typoCheck.rows += 1;
      const result = interpretSearch(keyword, { registry });
      const fixed = result.suggestion ?? result.normalized;
      if (fixed === normalize(normalizedKeyword)) stats.typoCheck.mappedToIntended += 1;
      else if (stats.typoCheck.unresolved.length < 15) stats.typoCheck.unresolved.push(`${keyword} -> ${fixed} (expected ${normalizedKeyword})`);
    }
  }
}

for (const [name, lines] of Object.entries(outputs)) writeFileSync(`${out}/${name}`, "﻿" + lines.join("\n") + "\n");
if (headers["keyword_master.csv"] !== header) throw new Error(`keyword_master.csv header changed: ${headers["keyword_master.csv"]}`);
stats.uniquePhrases = phrases.size;
stats.regenciesCovered = regencyCodes.size;
stats.provincesCovered = provinceCodes.size;
stats.unknownLocationSamples = [...unknownSamples];
stats.seeds = (outputs["keyword_seeds.csv"]?.length ?? 1) - 1;
stats.wilayahRows = (outputs["wilayah.csv"]?.length ?? 1) - 1;
stats.pages = { publishedLocal: published.size, draftLocal: visibleLocalPages({ includeDrafts: true }).length - published.size };
stats.registry = { source: registry.source, sha256: registry.sha256, ...registry.counts };
stats.note = "Synthetic research candidates; no measured search volume. Keyword count is not a page count or an index count.";

const summary = new URL("docs/seo/keyword-summary.json", root);
mkdirSync(fileURLToPath(new URL("docs/seo/", root)), { recursive: true });
writeFileSync(summary, JSON.stringify(stats, null, 2) + "\n");
console.log(JSON.stringify({ ...stats, typoCheck: { ...stats.typoCheck, unresolved: stats.typoCheck.unresolved.length } }));
