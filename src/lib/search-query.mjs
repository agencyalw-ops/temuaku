// Catalog search interpretation (SEO PRD V3.1 §6): normalises what a visitor typed, corrects known and near-miss
// spellings, recognises region names and category words, and drops the words that describe the whole product
// ("undangan digital", "nikah", "murah" …) so "undagan nikah bekasi" still lists templates instead of nothing.
// Server-side only and plain ESM (also run by node --test and the dataset scripts); nothing here is rendered as a
// keyword list: the page shows at most one "Maksud Anda …?" suggestion and a short note.

// Unicode NFKC, lower case, punctuation to spaces, collapsed whitespace.
export function normalize(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function slugify(text) {
  return normalize(String(text ?? "").normalize("NFKD").replace(/\p{M}/gu, "")).replace(/ /g, "-");
}

// Optimal string alignment distance (Damerau-Levenshtein with adjacent transpositions), cut off above `max`.
export function editDistance(a, b, max = Infinity) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let previous2 = null;
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    let best = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (previous2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) value = Math.min(value, previous2[j - 2] + 1);
      current.push(value);
      best = Math.min(best, value);
    }
    if (best > max) return max + 1;
    previous2 = previous;
    previous = current;
  }
  return previous[b.length];
}

// Known misspellings from the PRD's typo seed list. Exact entries win over fuzzy matching; brand and region names are
// corrected only through this list, never by distance (PRD: no auto-correcting names).
export const typoDictionary = {
  undagan: "undangan", undngan: "undangan", undangn: "undangan", undanggan: "undangan", undngn: "undangan", udangan: "undangan",
  onlne: "online", onlin: "online", olnine: "online", onine: "online",
  digtal: "digital", digitl: "digital", digial: "digital", dijital: "digital",
  pernikhan: "pernikahan", pernikahaan: "pernikahan", pernikan: "pernikahan", pernkahan: "pernikahan",
  nika: "nikah", nikha: "nikah",
  beksi: "bekasi", bekasii: "bekasi",
  wonosbo: "wonosobo", wonosoboo: "wonosobo",
  temauku: "temuaku", temuak: "temuaku", temuku: "temuaku",
};
const phraseFixes = [[/\btemu aku\b/g, "temuaku"], [/\btemuaku com\b/g, "temuaku"]];

// Words that describe the product itself, not a design: they narrow nothing, so they are not sent to the search.
export const genericWords = new Set(`undangan undangannya invitation invitations invite digital online daring nikah pernikahan
  perkawinan kawinan wedding weddings e web website situs platform aplikasi app link template templates desain design contoh
  inspirasi buat bikin membuat cara pesan order beli jasa vendor harga paket murah terjangkau premium custom tempat di ke untuk
  dan yang dengan the a of for in temuaku com kota kabupaten kab provinsi`.split(/\s+/).filter(Boolean));

// Indonesian style words mapped to catalog category slugs; used only when that category exists.
export const categoryWords = {
  klasik: "classic", classic: "classic", elegan: "classic", vintage: "classic",
  botanical: "botanical", botani: "botanical", floral: "botanical", bunga: "botanical",
  tradisional: "traditional", traditional: "traditional", adat: "traditional",
  minimalis: "minimalist", minimalist: "minimalist", minimal: "minimalist",
  modern: "modern",
};

function regionIndex(registry) {
  const names = new Map();
  const add = (key, entry) => {
    const normalized = normalize(key);
    if (!normalized) return;
    const list = names.get(normalized) ?? [];
    if (!list.some((item) => item.code === entry.code)) list.push(entry);
    names.set(normalized, list);
  };
  for (const province of registry?.provinces ?? []) {
    const entry = { code: province.code, name: province.name, kind: "province" };
    add(province.name, entry);
    for (const alias of province.aliases) add(alias, entry);
    for (const regency of province.regencies) {
      const item = { code: regency.code, name: regency.name, kind: "regency", province: province.name };
      add(regency.name, item);
      add(regency.shortName, item);
      for (const alias of regency.aliases) add(alias, item);
    }
  }
  for (const group of Object.keys(registry?.groups ?? {})) add(group, { code: group, name: "Jabodetabek", kind: "group" });
  return names;
}

const indexes = new WeakMap();
const placeWordSets = new WeakMap();

/**
 * @param {string} query what the visitor typed
 * @param {{ vocabulary?: string[], categories?: string[], registry?: object }} context
 *   vocabulary: words of published template names and categories; categories: existing category slugs;
 *   registry: src/data/wilayah.json
 * @returns {{ normalized: string, suggestion: string|null, search: string, category: string|null,
 *   regions: {code:string,name:string,kind:string}[], regionLabel: string|null, generic: boolean }}
 */
export function interpretSearch(query, { vocabulary = [], categories = [], registry = null } = {}) {
  let text = normalize(query).slice(0, 100);
  const normalized = text;
  for (const [pattern, replacement] of phraseFixes) text = text.replace(pattern, replacement);
  let regions = registry ? indexes.get(registry) : null;
  if (registry && !regions) indexes.set(registry, (regions = regionIndex(registry)));
  regions ??= new Map();

  const designWords = new Set(vocabulary.flatMap((item) => normalize(item).split(" ")).filter((word) => word.length > 1));
  let placeWords = registry ? placeWordSets.get(registry) : null;
  if (registry && !placeWords) placeWordSets.set(registry, (placeWords = new Set([...regions.keys()].flatMap((name) => name.split(" ")))));
  placeWords ??= new Set();
  // Words of region names are never "corrected" ("empat" in Empat Lawang is not a typo of "tempat").
  const known = (word) => designWords.has(word) || genericWords.has(word) || word in categoryWords || placeWords.has(word);
  const fuzzyTargets = [...new Set([...designWords, ...genericWords, ...Object.keys(categoryWords)])].filter((word) => word.length >= 4);

  const tokens = text ? text.split(" ") : [];
  const corrected = tokens.map((word) => {
    if (typoDictionary[word]) return typoDictionary[word];
    if (known(word) || /\d/.test(word)) return word;
    const max = word.length >= 8 ? 2 : word.length >= 5 ? 1 : 0;
    if (!max) return word;
    let best = null;
    let bestDistance = max + 1;
    let tie = false;
    for (const target of fuzzyTargets) {
      const distance = editDistance(word, target, max);
      if (distance < bestDistance) [best, bestDistance, tie] = [target, distance, false];
      else if (distance === bestDistance && distance <= max) tie = true;
    }
    return best && !tie ? best : word;
  });
  const correctedText = corrected.join(" ");

  // Region names: longest run of up to four words first ("kota bekasi", "jakarta selatan").
  const found = [];
  const remaining = [];
  for (let i = 0; i < corrected.length;) {
    let matched = 0;
    for (let size = Math.min(4, corrected.length - i); size >= 1 && !matched; size -= 1) {
      const phrase = corrected.slice(i, i + size).join(" ");
      if (regions.has(phrase) && !(size === 1 && (designWords.has(phrase) || phrase.length < 3))) {
        found.push({ phrase, matches: regions.get(phrase) });
        matched = size;
      }
    }
    if (matched) i += matched;
    else remaining.push(corrected[i++]);
  }

  let category = null;
  const terms = [];
  for (const word of remaining) {
    const slug = categoryWords[word];
    if (slug && categories.includes(slug) && !designWords.has(word)) category ??= slug;
    else if (!genericWords.has(word)) terms.push(word);
  }
  const matches = found.flatMap((item) => item.matches);
  const label = found.length
    ? found.map((item) => (item.matches.length === 1 ? item.matches[0].name : item.phrase.replace(/\b\p{L}/gu, (c) => c.toUpperCase()))).join(", ")
    : null;
  return {
    normalized,
    suggestion: correctedText !== normalized ? correctedText : null,
    search: terms.join(" "),
    category,
    regions: matches,
    regionLabel: label,
    generic: tokens.length > 0 && terms.length === 0,
  };
}
