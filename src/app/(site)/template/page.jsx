import { connection } from "next/server";
import { Suspense } from "react";
import { TemplateCatalog } from "@/components/template-catalog";
import { getCategories, getTemplates } from "@/lib/catalog";
import { sortOptions, toTemplateCard } from "@/lib/templates";

export const metadata = { title: "Katalog Template" };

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
    // Favorites are stored in this browser only, so that view loads the first 50 templates and filters them locally.
    const [list, categories] = await Promise.all([
      getTemplates(onlyFavorites
        ? { limit: 50, sort: "name" }
        : { page: filters.page, limit: pageSize, search: filters.q, category: filters.kategori, sort: filters.sort }),
      getCategories(),
    ]);
    loaded = { templates: list.data.map(toTemplateCard), meta: list.meta, categories };
  } catch {
    // Shown as "unavailable" below; never replaced by mock data.
  }
  return loaded
    ? <TemplateCatalog key={JSON.stringify(filters)} {...props} {...loaded} />
    : <TemplateCatalog {...props} templates={[]} meta={null} categories={[]} unavailable />;
}

export default function CatalogPage({ searchParams }) {
  return (
    <Suspense fallback={<p className="shell catalog-section" role="status">Memuat katalog template…</p>}>
      <CatalogResults searchParams={searchParams} />
    </Suspense>
  );
}
