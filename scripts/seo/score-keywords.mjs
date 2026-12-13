// Scores every keyword of the SEO PRD V3.1 dataset from 1 to 100 (a priority estimate, not search volume).
//
//   node scripts/seo/score-keywords.mjs [--in=data/seo] [--catalog=https://<backend>]
//
// Reads data/seo/keyword_master.csv (written by keyword-dataset.mjs) and writes data/seo/keyword_scores.csv
// (git-ignored) plus docs/seo/keyword-score-summary.json (counts per score band only).
//
// The dataset has no measured volume, so the score is built from what is known today (PRD §14: relevance, intent,
// content readiness; missing demand data stays "unknown"):
//   intent      0–35  how close the search is to ordering a wedding invitation (commercial > core > design …)
//   fit         0–20  does Temuaku actually offer it (styles in the catalog, real features; "custom", "premium",
//                     "gratis", "RSVP" and similar unsupported claims score low)
//   reach       0–20  national phrase > province > region; a region with its own page scores higher
//   page        0–15  a matching canonical page exists today (/, /template, /faq) vs the general /wilayah page
//   shape       0–10  2–4 word phrases are the clearest; very long or one-word phrases less so
// Typo rows are research only and are capped at 10. Re-run after Search Console data exists to replace estimates.
import { createReadStream, mkdirSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { normalize } from "../../src/lib/search-query.mjs";
import { registry, visibleLocalPages } from "../../src/lib/wilayah.mjs";

const args = Object.fromEntries(process.argv.slice(2).map((arg) => arg.replace(/^--/, "").split("=")));
const dir = args.in ?? "data/seo";
const catalog = (args.catalog ?? process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

// Words of live template and category names: a style the catalog really has.
let catalogWords = new Set();
if (/^https?:\/\//.test(catalog)) {
  try {
    const [templates, categories] = await Promise.all(["templates?limit=50&sort=name", "categories"].map(async (path) => {
      const response = await fetch(`${catalog}/api/catalog/${path}`, { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(String(response.status));
      return (await response.json()).data;
    }));
    catalogWords = new Set([...templates, ...categories].flatMap((item) => normalize(`${item.name} ${item.slug}`).split(" ")));
  } catch (error) {
    console.error(`catalog not reachable (${error.message}); style fit uses the built-in list only`);
  }
}

const intentPoints = { Commercial: 35, Core: 32, Brand: 30, Design: 26, "Self-service": 22, Feature: 18, Informational: 16, Alias: 24, English: 10, Typo: 0 };
// Styles and features Temuaku has today (catalog categories, template names, the 8 invitation fields and sections).
const supported = new Set(`modern minimalis minimalist elegan klasik classic botanical floral bunga cinematic editorial vintage retro aesthetic
  adat jawa tradisional traditional nusantara unik foto musik galeri maps google countdown link whatsapp mobile responsive preview
  cetak tanpa interaktif murah terjangkau harga paket jasa pesan order beli vendor tempat buat bikin`.split(/\s+/).filter(Boolean));
// Claims the product does not support (yet): keep their score low so no page promises them.
const unsupported = new Set("gratis free rsvp custom premium video 3d amplop hadiah kado scrapbook batak minang sunda bali islami".split(" "));
const targets = { Core: "/", Feature: "/", English: "/", Brand: "/", Commercial: "/template", Design: "/template", "Self-service": "/faq", Informational: "/faq" };
const faqAnswers = /harga|berapa|lama|aktif|apa itu|cara kerja|bagikan|membagikan|kirim|whatsapp|kelebihan|vs cetak|refund/;
const metroAliases = new Set(["jakarta selatan", "tangerang selatan", "surabaya"]);
const livePages = new Set(visibleLocalPages({ includeDrafts: false }).map((page) => page.regencyCode));
const draftPages = new Set(visibleLocalPages({ includeDrafts: true }).map((page) => page.regencyCode));
const regencyCode = new Map();
for (const province of registry.provinces) {
  for (const regency of province.regencies) regencyCode.set(`${normalize(province.name)}|${regency.type.toLowerCase()}|${normalize(regency.shortName)}`, regency.code);
}
const provinceAlias = { jakarta: "daerah khusus ibukota jakarta", "di yogyakarta": "daerah istimewa yogyakarta" };

function regionOf(key) {
  const parts = key.split("|").map((part) => normalize(part));
  if (parts.length !== 3) return null;
  const province = provinceAlias[parts[0]] ?? parts[0];
  return regencyCode.get(`${province}|${parts[1].replace(/ administrasi$/, "")}|${parts[2]}`) ?? null;
}

function score(row) {
  const words = normalize(row.keyword).split(" ");
  const meaning = normalize(row.normalized_keyword).split(" ");
  const intent = intentPoints[row.cluster] ?? 15;

  let fit = 14;
  if (meaning.some((word) => unsupported.has(word))) fit = 3;
  else if (meaning.some((word) => catalogWords.has(word) && !["the", "love", "of"].includes(word))) fit = 20;
  else if (meaning.some((word) => supported.has(word))) fit = 17;
  if (row.cluster === "English") fit = Math.min(fit, 12);
  if (row.cluster === "Self-service" && /sendiri|edit|publish/.test(row.normalized_keyword)) fit = Math.min(fit, 12);

  let reach;
  let page;
  if (row.variant_type === "national" || (!row.location_key && row.variant_type !== "typo")) {
    reach = 20;
    const target = targets[row.cluster] ?? "/";
    page = target === "/faq" ? (faqAnswers.test(row.normalized_keyword) ? 13 : 7) : 15;
  } else if (row.variant_type === "province") {
    reach = 10;
    page = 5;
  } else if (row.variant_type === "alias") {
    reach = metroAliases.has(normalize(row.location_key)) ? 10 : 8;
    page = 5;
  } else {
    const code = regionOf(row.location_key);
    if (code && livePages.has(code)) [reach, page] = [16, 15];
    else if (code && draftPages.has(code)) [reach, page] = [12, 6];
    else [reach, page] = [6, 5];
  }

  const shape = words.length >= 2 && words.length <= 4 ? 10 : words.length <= 6 ? 7 : words.length === 1 ? 5 : 4;
  let total = intent + fit + reach + page + shape;
  if (row.publication_status === "research_only" || row.variant_type === "typo") total = Math.min(total, 10);
  return { score: Math.max(1, Math.min(100, Math.round(total))), intent, fit, reach, page, shape };
}

const header = "keyword,normalized_keyword,cluster,location_key,variant_type,score,band,intent,fit,reach,page,shape,evidence";
const band = (value) => (value >= 80 ? "A" : value >= 60 ? "B" : value >= 40 ? "C" : value >= 20 ? "D" : "E");
const lines = [header];
const bands = { A: 0, B: 0, C: 0, D: 0, E: 0 };
const byCluster = {};
let columns = null;
let rows = 0;
for await (const raw of createInterface({ input: createReadStream(`${dir}/keyword_master.csv`, "utf8"), crlfDelay: Infinity })) {
  const line = raw.replace(/^﻿/, "");
  if (!line.trim()) continue;
  if (!columns) { columns = line.split(","); continue; }
  const cells = line.split(",");
  const row = Object.fromEntries(columns.map((column, index) => [column, cells[index] ?? ""]));
  const result = score(row);
  const grade = band(result.score);
  bands[grade] += 1;
  const cluster = (byCluster[row.cluster] ??= { rows: 0, total: 0, max: 0 });
  cluster.rows += 1;
  cluster.total += result.score;
  cluster.max = Math.max(cluster.max, result.score);
  rows += 1;
  lines.push([row.keyword, row.normalized_keyword, row.cluster, row.location_key, row.variant_type, result.score, grade,
    result.intent, result.fit, result.reach, result.page, result.shape, "estimate_no_volume"].join(","));
}
writeFileSync(`${dir}/keyword_scores.csv`, "﻿" + lines.join("\n") + "\n");
const summary = {
  rows,
  bands: { "A (80-100)": bands.A, "B (60-79)": bands.B, "C (40-59)": bands.C, "D (20-39)": bands.D, "E (1-19)": bands.E },
  averageByCluster: Object.fromEntries(Object.entries(byCluster).map(([key, value]) => [key, { rows: value.rows, average: Math.round(value.total / value.rows), max: value.max }])),
  catalogWords: catalogWords.size,
  note: "Priority estimate from intent, product fit, reach, page readiness and phrase shape. No measured search volume; replace with Search Console data when available.",
};
const root = new URL("../../", import.meta.url);
mkdirSync(fileURLToPath(new URL("docs/seo/", root)), { recursive: true });
writeFileSync(new URL("docs/seo/keyword-score-summary.json", root), JSON.stringify(summary, null, 2) + "\n");
console.log(JSON.stringify(summary));
