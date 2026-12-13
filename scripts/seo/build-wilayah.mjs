// Builds src/data/wilayah.json, the region registry used by /wilayah and the catalog search (SEO PRD V3.1 §4).
//
//   node scripts/seo/build-wilayah.mjs <provinces.csv> <regencies.csv> [--source=<url of the folder>]
//
// Input: the two CSVs of the dataset named in the PRD (id,name and id,province_id,name). The script does not invent
// rows: it fails unless every row parses, codes are unique, every regency points at a known province, and the counts
// match the PRD baseline (38 provinces, 514 regencies: 416 kabupaten and 98 kota). Names are kept as the source has
// them; the source URL, the date and a sha256 of both files are stored so a later release can be compared.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { slugify } from "../../src/lib/search-query.mjs";

const args = process.argv.slice(2);
const files = args.filter((arg) => !arg.startsWith("--"));
const source = args.find((arg) => arg.startsWith("--source="))?.slice(9)
  ?? "https://github.com/prodhokter/dataset-wilayah-indonesia/tree/master/clean";
if (files.length !== 2) {
  console.error("usage: node scripts/seo/build-wilayah.mjs <provinces.csv> <regencies.csv> [--source=<url>]");
  process.exit(2);
}

// Aliases map common spellings and areas below kabupaten/kota level to the unit that contains them (PRD §4, §6).
// Kecamatan names are kept as aliases only; no page is made for them.
const aliases = {
  3171: ["jakpus", "jakarta pusat"],
  3172: ["jakut", "jakarta utara"],
  3173: ["jakbar", "jakarta barat"],
  3174: ["jaksel", "jakarta selatan"],
  3175: ["jaktim", "jakarta timur"],
  3216: ["cikarang"],
  3275: ["jatiasih"],
  3307: ["kalikajar"],
  3372: ["solo"],
  3471: ["jogja", "yogya", "jogjakarta"],
  3578: ["sby"],
  3674: ["tangsel"],
};
const provinceAliases = { 31: ["jakarta", "dki jakarta", "dki"], 34: ["di yogyakarta", "diy", "jogja", "yogya", "jogjakarta"] };
// Jabodetabek is a metropolitan area, not an administrative unit: it is kept as a named group.
const groups = { jabodetabek: [3171, 3172, 3173, 3174, 3175, 3101, 3201, 3271, 3276, 3603, 3671, 3674, 3216, 3275] };

function rows(path, columns) {
  const text = readFileSync(path, "utf8").replace(/^﻿/, "");
  const [header, ...lines] = text.split(/\r?\n/).filter(Boolean);
  if (header.trim() !== columns.join(",")) throw new Error(`${path}: header must be ${columns.join(",")}`);
  return lines.map((line, index) => {
    const parts = line.split(",");
    if (parts.length !== columns.length || parts.some((part) => !part.trim())) throw new Error(`${path}:${index + 2}: bad row`);
    return Object.fromEntries(columns.map((column, i) => [column, parts[i].trim()]));
  });
}

function unique(list, key, label) {
  const seen = new Set();
  for (const item of list) {
    if (seen.has(item[key])) throw new Error(`duplicate ${label}: ${item[key]}`);
    seen.add(item[key]);
  }
}

const [provinceFile, regencyFile] = files;
const provinceRows = rows(provinceFile, ["id", "name"]);
const regencyRows = rows(regencyFile, ["id", "province_id", "name"]);
const provinces = provinceRows.map(({ id, name }) => ({ code: id, name, slug: slugify(name), aliases: provinceAliases[id] ?? [], regencies: [] }));
unique(provinces, "code", "province code");
unique(provinces, "slug", "province slug");
const byCode = new Map(provinces.map((item) => [item.code, item]));

for (const { id, province_id: provinceId, name } of regencyRows) {
  const province = byCode.get(provinceId);
  if (!province) throw new Error(`regency ${id} points at unknown province ${provinceId}`);
  if (!id.startsWith(provinceId)) throw new Error(`regency ${id} code does not start with its province ${provinceId}`);
  const type = /^Kota /.test(name) ? "Kota" : /^Kabupaten /.test(name) ? "Kabupaten" : null;
  if (!type) throw new Error(`regency ${id}: name must start with Kabupaten or Kota: ${name}`);
  const shortName = name.replace(/^(Kabupaten|Kota)( Administrasi)? /, "");
  province.regencies.push({ code: id, type, name, shortName, slug: slugify(name), aliases: aliases[id] ?? [] });
}
const regencies = provinces.flatMap((item) => item.regencies);
unique(regencies, "code", "regency code");
unique(regencies, "slug", "regency slug");
for (const [group, codes] of Object.entries(groups)) {
  for (const code of codes) if (!regencies.some((item) => item.code === String(code))) throw new Error(`group ${group}: unknown code ${code}`);
}

const counts = {
  provinces: provinces.length,
  regencies: regencies.length,
  kabupaten: regencies.filter((item) => item.type === "Kabupaten").length,
  kota: regencies.filter((item) => item.type === "Kota").length,
};
const expected = { provinces: 38, regencies: 514, kabupaten: 416, kota: 98 };
for (const [key, value] of Object.entries(expected)) {
  if (counts[key] !== value) throw new Error(`expected ${value} ${key}, the source has ${counts[key]}: check the release before importing`);
}

const checksum = createHash("sha256").update(readFileSync(provinceFile)).update(readFileSync(regencyFile)).digest("hex");
const registry = {
  source,
  retrievedAt: new Date().toISOString().slice(0, 10),
  sha256: checksum,
  counts,
  groups: Object.fromEntries(Object.entries(groups).map(([key, codes]) => [key, codes.map(String)])),
  provinces,
};
const target = fileURLToPath(new URL("../../src/data/wilayah.json", import.meta.url));
writeFileSync(target, JSON.stringify(registry) + "\n");
console.log(JSON.stringify({ written: "src/data/wilayah.json", ...counts, sha256: checksum }));
