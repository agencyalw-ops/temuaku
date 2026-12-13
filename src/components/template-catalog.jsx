"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Heart, LayoutGrid, ListFilter, Search } from "lucide-react";
import { useState, useTransition } from "react";
import { formatPrice, sortOptions } from "@/lib/templates";
import { FavoriteButton, useFavorites } from "./favorite-button";
import { InvitationCard } from "./invitation-card";

function CategoryChips({ categories, category, setCategory, className = "" }) {
  return (
    <div className={`filter-chips ${className}`} role="group" aria-label="Kategori template">
      <button type="button" aria-pressed={!category} onClick={() => setCategory("")}>Semua</button>
      {categories.map((item) => (
        <button type="button" key={item.slug} aria-pressed={category === item.slug} onClick={() => setCategory(item.slug)}>{item.name}</button>
      ))}
    </div>
  );
}

function SortSelect({ sort, setSort, className = "" }) {
  return (
    <label className={`sort-input ${className}`}>
      <span className="sr-only">Urutkan template</span>
      <select value={sort} onChange={(event) => setSort(event.target.value)}>
        {sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
  );
}

// The first card is the catalog's LCP image on phones and desktops; the first row is visible on first paint.
const cardPriority = (index) => (index === 0 ? "high" : index < 4 ? "eager" : undefined);

function TemplateCard({ template, priority }) {
  const url = `/template/${template.slug}`;
  return (
    <article className="template-card">
      <div className="template-card__media">
        <Link className="template-card__art-link" href={url} aria-label={`Detail ${template.name}`}><InvitationCard template={template} priority={priority} /></Link>
        <FavoriteButton template={template} />
      </div>
      <div className="template-card__info">
        <p>{template.category}</p>
        <h3><Link href={url}>{template.name}</Link></h3>
        <p className="template-card__price"><span className="desktop-catalog-label">Mulai </span>{formatPrice(template.price)}</p>
        <div className="template-card__actions">
          <Link className="button button--outline" href={`${url}/preview`} aria-label={`Preview ${template.name}`}>Preview</Link>
          <Link className="button button--forest" href={url} aria-label={`Lihat detail ${template.name}`}>Detail</Link>
        </div>
      </div>
    </article>
  );
}

function Unavailable({ message = "Katalog sedang tidak tersedia. Coba muat ulang beberapa saat lagi." }) {
  return (
    <div className="empty-state" role="status">
      <p>{message}</p>
      <button type="button" className="button button--outline" onClick={() => window.location.reload()}>Muat ulang</button>
    </div>
  );
}

// Home section: the newest templates, filtered by category in the browser.
export function HomeCatalog({ templates, categories, unavailable = false }) {
  const [category, setCategory] = useState("");
  const matches = templates.filter((item) => !category || item.categorySlug === category);
  const used = categories.filter((item) => templates.some((template) => template.categorySlug === item.slug));
  return (
    <section id="template-koleksi" className="catalog-section catalog-section--home" aria-labelledby="catalog-heading">
      <div className="shell">
        <div className="catalog-heading">
          <div><h2 id="catalog-heading" className="serif-heading">Find your perfect invitation.</h2></div>
          <Link href="/template" className="text-link">Lihat katalog</Link>
        </div>
        {unavailable ? <Unavailable /> : (
          <>
            {used.length > 0 && <CategoryChips categories={used} category={category} setCategory={setCategory} />}
            <div className="catalog-results">
              {matches.length > 0
                ? <div className="template-grid">{matches.map((template) => <TemplateCard key={template.slug} template={template} />)}</div>
                : <div className="empty-state"><p>Belum ada template yang diterbitkan.</p></div>}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

// Full catalog: search, category and sort live in the URL and are applied by the backend.
// What the search understood (server-side, src/lib/search-query.mjs): a spelling suggestion, a region or category
// recognised in the query, or a query made only of general words, so an empty-looking search still explains itself.
function SearchNote({ note, hrefFor }) {
  if (!note) return null;
  return (
    <div className="catalog-search-note">
      {note.suggestion && <p>Maksud Anda: <Link href={hrefFor({ q: note.suggestion })} scroll={false}>{note.suggestion}</Link>?</p>}
      {note.category && <p>Menampilkan kategori {note.category}.</p>}
      {note.generic && !note.category && <p>Menampilkan semua template.</p>}
      {note.region && <p>Temuaku melayani pemesanan online untuk acara di {note.region} dan seluruh Indonesia. <Link href="/wilayah">Lihat wilayah layanan</Link></p>}
    </div>
  );
}

export function TemplateCatalog({ templates, meta, categories, filters, onlyFavorites = false, showFilters = false, unavailable = false, searchNote = null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [favorites] = useFavorites();
  const [query, setQuery] = useState(filters.q);
  const [filtersOpen, setFiltersOpen] = useState(showFilters);
  const activeFilters = Number(Boolean(filters.kategori));
  const shown = onlyFavorites ? templates.filter((item) => favorites.includes(item.slug)) : templates;
  const pages = meta ? Math.max(1, Math.ceil(meta.total / meta.limit)) : 1;

  function hrefFor(changes) {
    const next = { ...filters, page: 1, ...changes };
    const params = new URLSearchParams();
    if (next.q) params.set("q", next.q);
    if (next.kategori) params.set("kategori", next.kategori);
    if (next.sort && next.sort !== "newest") params.set("urut", next.sort);
    if (next.page > 1) params.set("halaman", String(next.page));
    if (onlyFavorites) params.set("favorit", "1");
    if (filtersOpen) params.set("filter", "1");
    return `${pathname}${params.size ? `?${params}` : ""}`;
  }

  function navigate(changes) {
    startTransition(() => router.replace(hrefFor(changes), { scroll: false }));
  }

  // Previous/next are real links (crawlable pagination with self-canonical pages); a click still navigates in place.
  function pageLink(page, enabled, label) {
    if (!enabled) return <span className="button button--outline" aria-disabled="true">{label}</span>;
    return (
      <Link className="button button--outline" href={hrefFor({ page })} scroll={false} aria-disabled={pending || undefined}
        onClick={(event) => { event.preventDefault(); if (!pending) navigate({ page }); }}>
        {label}
      </Link>
    );
  }

  function resetFilters() {
    setQuery("");
    navigate({ q: "", kategori: "", sort: "newest" });
  }

  const title = onlyFavorites ? "Favorit Saya" : <><span className="desktop-catalog-label">Katalog </span>Template</>;

  return (
    <section id="template-koleksi" className="catalog-section" aria-labelledby="catalog-heading" aria-busy={pending}>
      <div className="shell">
        <div className="catalog-heading">
          <div>
            <h1 id="catalog-heading" className="serif-heading">{title}</h1>
            <p>{onlyFavorites ? "Desain undangan yang kalian simpan di browser ini." : "Pilih desain undangan pernikahan yang sesuai dengan cerita kalian."}</p>
            {/* Phones: Favorit used to be in the header menu, which the bottom bar replaced. */}
            <Link className="catalog-favorites-link" href={onlyFavorites ? "/template" : "/template?favorit=1"}>
              {onlyFavorites ? <><LayoutGrid size={16} aria-hidden="true" /> Semua template</> : <><Heart size={16} aria-hidden="true" /> Favorit saya</>}
            </Link>
          </div>
        </div>
        <div className="catalog-layout">
          <form className="catalog-toolbar" role="search" onSubmit={(event) => { event.preventDefault(); navigate({ q: query.trim().slice(0, 100) }); }}>
            <label className="search-input">
              <Search size={19} aria-hidden="true" /><span className="sr-only">Cari template</span>
              <input type="search" placeholder="Cari template…" value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)}
                onBlur={() => { if (query.trim() !== filters.q) navigate({ q: query.trim().slice(0, 100) }); }} />
            </label>
            <SortSelect sort={filters.sort} setSort={(sort) => navigate({ sort })} className="catalog-sort--desktop" />
            <button className="catalog-filters__toggle" type="button"
              aria-label={activeFilters ? `Filter template (${activeFilters})` : "Filter template"}
              aria-expanded={filtersOpen} aria-controls="catalog-filter-options" onClick={() => setFiltersOpen(!filtersOpen)}>
              <ListFilter size={20} aria-hidden="true" />
              {activeFilters > 0 && <span aria-hidden="true">{activeFilters}</span>}
            </button>
          </form>
          <CategoryChips className="catalog-category-chips" categories={categories} category={filters.kategori} setCategory={(kategori) => navigate({ kategori })} />
          <aside className="catalog-filters" data-filters-open={filtersOpen} aria-label="Filter template">
            <div className="catalog-filters__body" id="catalog-filter-options">
              <fieldset>
                <legend>Kategori</legend>
                <label><input type="radio" name="category" checked={!filters.kategori} onChange={() => navigate({ kategori: "" })} />Semua</label>
                {categories.map((item) => (
                  <label key={item.slug}><input type="radio" name="category" checked={filters.kategori === item.slug} onChange={() => navigate({ kategori: item.slug })} />{item.name}</label>
                ))}
              </fieldset>
              <SortSelect sort={filters.sort} setSort={(sort) => navigate({ sort })} className="catalog-sort--mobile" />
              <button type="button" className="text-link" onClick={resetFilters}>Reset filter</button>
            </div>
          </aside>
          <div className="catalog-results">
            {unavailable ? <Unavailable /> : (
              <>
                <div className="catalog-meta">
                  <span role="status">{pending ? "Memuat…" : `${onlyFavorites ? shown.length : meta?.total ?? shown.length} template`}</span>
                  {pages > 1 && !onlyFavorites && <span>Halaman {filters.page} dari {pages}</span>}
                </div>
                {!onlyFavorites && <SearchNote note={searchNote} hrefFor={hrefFor} />}
                {shown.length > 0 ? (
                  <div className="template-grid">{shown.map((template, index) => <TemplateCard key={template.slug} template={template} priority={cardPriority(index)} />)}</div>
                ) : onlyFavorites ? (
                  <div className="empty-state">
                    <p>Belum ada template favorit.</p>
                    <Link href="/template" className="button button--outline">Jelajahi template</Link>
                  </div>
                ) : (
                  <div className="empty-state"><p>Belum ada template yang cocok.</p><button type="button" className="button button--outline" onClick={resetFilters}>Reset filter</button></div>
                )}
                {pages > 1 && !onlyFavorites && (
                  <nav className="catalog-pagination" aria-label="Halaman katalog">
                    {pageLink(filters.page - 1, filters.page > 1, "Sebelumnya")}
                    {pageLink(filters.page + 1, filters.page < pages, "Berikutnya")}
                  </nav>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
