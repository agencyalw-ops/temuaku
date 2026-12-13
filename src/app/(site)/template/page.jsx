import { connection } from "next/server";
import { Suspense } from "react";
import { TemplateCatalog } from "@/components/template-catalog";
import { getCategories, getTemplates } from "@/lib/catalog";
import { pageMetadata } from "@/lib/seo";
import { sortOptions, toTemplateCard } from "@/lib/templates";
import { interpretSearch } from "@/lib/search-query.mjs";
import { registry } from "@/lib/wilayah.mjs";
import { TemplateGridSkeleton } from "@/components/skeletons";

// Plain catalog pages are indexable with a self-canonical URL (page 2+ included); search, filter, sort and favourites
// views are noindex so they do not compete with the catalog and template pages (they stay reachable for visitors).
export async function generateMetadata({ searchParams }) {
  const { q, kategori, urut, halaman, favorit, filter } = await searchParams;
  const page = Number.parseInt(halaman, 10);
  const paged = Number.isInteger(page) && page > 1 && page <= 1000 && String(page) === halaman;
  // A page number past the last catalog page shows an empty list: not indexable.
  let pastEnd = false;
  if (paged) {
    try {
      const { meta } = await getTemplates({ page: 1, limit: pageSize, sort: "newest" });
      pastEnd = page > Math.max(1, Math.ceil(meta.total / pageSize));
    } catch {
      pastEnd = true;
    }
  }
  const variant = [q, kategori, urut, favorit, filter].some((value) => value !== undefined) || (halaman !== undefined && !paged) || pastEnd;
  return pageMetadata({
    title: paged ? `Katalog Template Undangan Pernikahan Digital, Halaman ${page}` : "Katalog Template Undangan Pernikahan Digital",
    description: "Jelajahi template undangan pernikahan digital Temuaku: lihat desain, fitur, dan harga paket, coba edit dengan data kalian, lalu pilih yang paling cocok.",
    path: paged ? `/template?halaman=${page}` : "/template",
    index: !variant,
  });
}

const pageSize = 12;

async function CatalogResults({ searchParams }) {
  await connection();
  const { q, kategori, urut, halaman, favorit, filter } = await searchParams;
  const onlyFavorites = favorit === "1";
  const filters = {
    q: typeof q === "string" ? q.trim().slice(0, 100) : "",
    kategori: typeof kategori === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(kategori) && kategori.length <= 80 ? kategori : "",
    sort: sortOptions.some((option) => option.value === urut) ? urut : "newest",
    page: Math.min(1000, Math.max(1, Number.parseInt(halaman, 10) || 1)),
  };
  const props = { filters, onlyFavorites, showFilters: filter === "1" };
  let loaded = null;
  try {
    // A search is interpreted first (typos, region names, general words such as "undangan nikah"); the words left
    // over go to the backend, which matches them in template names and descriptions.
    let search = filters.q;
    let category = filters.kategori;
    let searchNote = null;
    if (filters.q && !onlyFavorites) {
      const [names, categoryList] = await Promise.all([getTemplates({ limit: 50, sort: "name" }), getCategories()]);
      const vocabulary = [...names.data.map((item) => item.name), ...categoryList.flatMap((item) => [item.name, item.slug])];
      const meaning = interpretSearch(filters.q, { vocabulary, categories: categoryList.map((item) => item.slug), registry });
      search = meaning.search;
      if (!category && meaning.category) category = meaning.category;
      const categoryName = !filters.kategori && meaning.category ? categoryList.find((item) => item.slug === meaning.category)?.name : null;
      if (meaning.suggestion || meaning.regionLabel || meaning.generic || categoryName) {
        searchNote = { suggestion: meaning.suggestion, region: meaning.regionLabel, generic: meaning.generic, category: categoryName ?? null };
      }
    }
    // Favorites are stored in this browser only, so that view loads the first 50 templates and filters them locally.
    const [list, categories] = await Promise.all([
      getTemplates(onlyFavorites
        ? { limit: 50, sort: "name" }
        : { page: filters.page, limit: pageSize, search, category, sort: filters.sort }),
      getCategories(),
    ]);
    loaded = { templates: list.data.map(toTemplateCard), meta: list.meta, categories, searchNote };
  } catch {
    // Shown as "unavailable" below; never replaced by mock data.
  }
  return loaded
    ? <TemplateCatalog key={JSON.stringify(filters)} {...props} {...loaded} />
    : <TemplateCatalog {...props} templates={[]} meta={null} categories={[]} unavailable />;
}

export default function CatalogPage({ searchParams }) {
  return (
    <Suspense fallback={<TemplateGridSkeleton label="Memuat katalog template…" count={12} toolbar />}>
      <CatalogResults searchParams={searchParams} />
    </Suspense>
  );
}
