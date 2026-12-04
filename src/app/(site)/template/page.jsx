import { Suspense } from "react";
import { TemplateCatalog } from "@/components/template-catalog";
import { categories } from "@/lib/templates";

export const metadata = { title: "Katalog Template" };

async function CatalogResults({ searchParams }) {
  const { q, kategori, favorit, filter } = await searchParams;
  const initialQuery = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const initialCategory = categories.includes(kategori) ? kategori : "Semua";
  const onlyFavorites = favorit === "1";
  const showFilters = filter === "1";

  return (
    <TemplateCatalog
      key={JSON.stringify([initialQuery, initialCategory, onlyFavorites, showFilters])}
      initialQuery={initialQuery}
      initialCategory={initialCategory}
      onlyFavorites={onlyFavorites}
      showFilters={showFilters}
    />
  );
}

export default function CatalogPage({ searchParams }) {
  return (
    <Suspense fallback={<p className="shell catalog-section" role="status">Memuat katalog template…</p>}>
      <CatalogResults searchParams={searchParams} />
    </Suspense>
  );
}
