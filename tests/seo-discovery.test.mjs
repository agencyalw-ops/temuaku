// SEO PRD V3.1 P0 checks: search normalisation and typo mapping, region registry, local-page publication gate.
// Run: node --test tests/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { editDistance, interpretSearch, normalize, slugify, typoDictionary } from "../src/lib/search-query.mjs";
import { localPages, placeholder, publishProblems, publishable } from "../src/content/wilayah/pages.mjs";
import { findLocalPage, localPagePath, registry, visibleLocalPages } from "../src/lib/wilayah.mjs";

const vocabulary = ["Botanical Garden", "Eternal Java", "Golden Heritage", "Celestial", "Classic", "classic", "Minimalist", "minimalist", "Modern", "modern", "Botanical", "botanical"];
const categories = ["classic", "botanical", "traditional", "minimalist", "modern"];
const read = (query) => interpretSearch(query, { vocabulary, categories, registry });

test("normalize: NFKC, lower case, punctuation and spaces", () => {
  assert.equal(normalize("  Undangan—ＤＩＧＩＴＡＬ,  Bekasi!! "), "undangan digital bekasi");
  assert.equal(slugify("Kota Administrasi Jakarta Selatan"), "kota-administrasi-jakarta-selatan");
});

test("editDistance counts an adjacent transposition as one edit", () => {
  assert.equal(editDistance("olnine", "online"), 1);
  assert.equal(editDistance("undangan", "undangan"), 0);
  assert.equal(editDistance("abcdef", "uvwxyz", 2), 3);
});

test("known typos map to the intended words, with a suggestion", () => {
  assert.equal(read("undagan onlne").suggestion, "undangan online");
  assert.equal(read("Undangan Pernikhan").suggestion, "undangan pernikahan");
  assert.equal(read("temu aku").suggestion, "temuaku");
  for (const [typo, word] of Object.entries(typoDictionary)) assert.equal(read(typo).suggestion, word);
});

test("near misses of template words are corrected only when unambiguous", () => {
  assert.equal(read("botanicl").suggestion, "botanical");
  assert.equal(read("etrenal java").suggestion, "eternal java", "a swapped pair of letters is one edit");
  assert.equal(read("etrnl").suggestion, null, "short words stay as typed when two edits would be needed");
  assert.equal(read("kahfi").suggestion, null, "unknown names are never auto-corrected");
});

test("general product words show the whole catalog", () => {
  const result = read("undangan nikah digital murah");
  assert.equal(result.search, "");
  assert.equal(result.generic, true);
  assert.equal(result.suggestion, null);
});

test("region names are recognised, ambiguous ones keep both units, place words are not corrected", () => {
  const bekasi = read("undangan digital bekasi");
  assert.equal(bekasi.search, "");
  assert.deepEqual(bekasi.regions.map((item) => item.code).sort(), ["3216", "3275"]);
  assert.equal(bekasi.regionLabel, "Bekasi");
  assert.equal(read("undangan kota bekasi").regionLabel, "Kota Bekasi");
  assert.equal(read("undangan nikah jaksel").regionLabel, "Kota Administrasi Jakarta Selatan");
  assert.equal(read("undangan wonosbo").regionLabel, "Kabupaten Wonosobo");
  assert.equal(read("undangan online empat lawang").suggestion, null);
});

test("category words filter by category; design words are searched", () => {
  assert.equal(read("undangan minimalis").category, "minimalist");
  assert.equal(read("undangan adat").category, "traditional");
  assert.equal(read("eternal java").search, "eternal java");
  assert.equal(read("eternal java").category, null);
});

test("registry: official counts, unique codes, ambiguous names kept apart", () => {
  assert.deepEqual(registry.counts, { provinces: 38, regencies: 514, kabupaten: 416, kota: 98 });
  const regencies = registry.provinces.flatMap((province) => province.regencies);
  assert.equal(new Set(regencies.map((item) => item.code)).size, 514);
  assert.equal(new Set(regencies.map((item) => item.slug)).size, 514);
  for (const pair of [["Kota Bekasi", "Kabupaten Bekasi"], ["Kota Bogor", "Kabupaten Bogor"], ["Kota Magelang", "Kabupaten Magelang"]]) {
    for (const name of pair) assert.equal(regencies.filter((item) => item.name === name).length, 1, name);
  }
  assert.equal(regencies.find((item) => item.shortName === "Wonosobo").type, "Kabupaten");
});

test("local pages: drafts cannot publish and are hidden outside development", () => {
  for (const page of localPages) {
    assert.ok(publishProblems(page).length > 0, `${page.title} must not be publishable yet`);
    assert.equal(publishable(page), false);
  }
  assert.deepEqual(visibleLocalPages({ includeDrafts: false }), []);
  assert.equal(visibleLocalPages({ includeDrafts: true }).length, localPages.length);
  assert.equal(findLocalPage("jawa-tengah", "kabupaten-wonosobo", { includeDrafts: false }), null);
  assert.equal(localPagePath(localPages[1]), "/wilayah/jawa-tengah/kabupaten-wonosobo");

  const ready = { ...localPages[1], status: "PUBLISHED", sections: [{ heading: "Adat", paragraphs: ["Teks asli."] }], evidence: ["https://contoh.sumber"], reviewedBy: "Pemilik", reviewedAt: "2026-12-13" };
  assert.deepEqual(publishProblems(ready), []);
  assert.equal(publishable(ready), true);
  assert.ok(publishProblems({ ...ready, sections: [{ heading: "x", paragraphs: [placeholder] }] }).includes("masih berisi placeholder"));
  assert.ok(publishProblems({ ...ready, evidence: [] }).includes("belum ada bukti/sumber lokal"));
});

test("no keyword lists, typos or meta keywords in public pages", () => {
  const files = ["src/app/(site)/wilayah/page.jsx", "src/app/(site)/wilayah/[provinsi]/[kota]/page.jsx", "src/app/layout.jsx", "src/lib/seo.js", "src/components/footer.jsx"];
  for (const file of files) {
    const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(text, /keywords\s*:/, `${file} must not set meta keywords`);
    for (const typo of ["undagan", "onlne", "temauku", "beksi"]) assert.ok(!text.includes(typo), `${file} must not contain "${typo}"`);
  }
});
