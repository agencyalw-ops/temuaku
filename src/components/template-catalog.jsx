"use client";

import Link from "next/link";
import { ChevronDown, ListFilter, Search } from "lucide-react";
import { useState } from "react";
import { categories, formatPrice, templates } from "@/lib/templates";
import { FavoriteButton, useFavorites } from "./favorite-button";
import { InvitationCard } from "./invitation-card";

const categoryLabels = { Classic: "Klasik", Minimalist: "Minimalis", Botanical: "Botani", Traditional: "Tradisional" };

function CategoryChips({ category, setCategory, className = "" }) {
  return (
    <div className={`filter-chips ${className}`} role="group" aria-label="Kategori template">
      {categories.map((item) => (
        <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>
          {categoryLabels[item] ?? item}
        </button>
      ))}
    </div>
  );
}

function SortSelect({ sort, setSort, className = "" }) {
  return (
    <label className={`sort-input ${className}`}>
      <span className="sr-only">Urutkan template</span>
      <select value={sort} onChange={(event) => setSort(event.target.value)}>
        <option value="recommended">Rekomendasi</option>
        <option value="lowest">Harga terendah</option>
        <option value="highest">Harga tertinggi</option>
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
  );
}

function TemplateCard({ template }) {
  const url = `/template/${template.slug}`;
  return (
    <article className="template-card">
      <div className="template-card__media">
        <Link className="template-card__art-link" href={url} aria-label={`Detail ${template.name}`}><InvitationCard template={template} /></Link>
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

export function TemplateCatalog({
  compact = false,
  initialQuery = "",
  initialCategory = "Semua",
  onlyFavorites = false,
  showFilters = false,
}) {
  const [favorites] = useFavorites();
  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState("recommended");
  const [maxPrice, setMaxPrice] = useState(150000);
  const [filtersOpen, setFiltersOpen] = useState(showFilters);
  const activeFilters = Number(category !== "Semua") + Number(maxPrice < 150000);
  const matches = templates.filter((item) => (
    (!onlyFavorites || favorites.includes(item.slug)) &&
    (category === "Semua" || item.category === category) &&
    `${item.name} ${item.category} ${categoryLabels[item.category] ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()) &&
    item.price <= maxPrice
  ));
  if (sort === "lowest") matches.sort((a, b) => a.price - b.price);
  if (sort === "highest") matches.sort((a, b) => b.price - a.price);
  const Heading = compact ? "h2" : "h1";
  const title = compact ? "Find your perfect invitation." : onlyFavorites ? "Favorit Saya" : <><span className="desktop-catalog-label">Katalog </span>Template</>;
  const noFavorites = onlyFavorites && favorites.length === 0;

  function resetFilters() {
    setQuery("");
    setCategory("Semua");
    setMaxPrice(150000);
    setSort("recommended");
  }

  return (
    <section id="template-koleksi" className={`catalog-section ${compact ? "catalog-section--home" : ""}`} aria-labelledby="catalog-heading">
      <div className="shell">
        <div className="catalog-heading">
          <div>
            <Heading id="catalog-heading" className="serif-heading">{title}</Heading>
            {!compact && <p>{onlyFavorites ? "Desain undangan yang kalian simpan." : "Pilih desain undangan pernikahan yang sesuai dengan cerita kalian."}</p>}
          </div>
          {compact && <Link href="/template" className="text-link">Lihat katalog</Link>}
        </div>
        <div className={compact ? undefined : "catalog-layout"}>
          {compact ? (
            <CategoryChips category={category} setCategory={setCategory} />
          ) : (
            <>
              <div className="catalog-toolbar">
                <label className="search-input">
                  <Search size={19} aria-hidden="true" /><span className="sr-only">Cari template</span>
                  <input type="search" placeholder="Cari template…" value={query} onChange={(event) => setQuery(event.target.value)} />
                </label>
                <SortSelect sort={sort} setSort={setSort} className="catalog-sort--desktop" />
                <button className="catalog-filters__toggle" type="button"
                  aria-label={activeFilters ? `Filter template (${activeFilters})` : "Filter template"}
                  aria-expanded={filtersOpen} aria-controls="catalog-filter-options" onClick={() => setFiltersOpen(!filtersOpen)}>
                  <ListFilter size={20} aria-hidden="true" />
                  {activeFilters > 0 && <span aria-hidden="true">{activeFilters}</span>}
                </button>
              </div>
              <CategoryChips className="catalog-category-chips" category={category} setCategory={setCategory} />
              <aside className="catalog-filters" data-filters-open={filtersOpen} aria-label="Filter template">
                <div className="catalog-filters__body" id="catalog-filter-options">
                  <fieldset>
                    <legend>Kategori</legend>
                    {categories.map((item) => (
                      <label key={item}><input type="radio" name="category" checked={category === item} onChange={() => setCategory(item)} />{categoryLabels[item] ?? item}</label>
                    ))}
                  </fieldset>
                  <div className="price-filter">
                    <label htmlFor="max-price">Harga maksimum</label>
                    <input id="max-price" type="range" min="90000" max="150000" step="1000" value={maxPrice} onChange={(event) => setMaxPrice(Number(event.target.value))} aria-valuetext={formatPrice(maxPrice)} />
                    <output htmlFor="max-price">{formatPrice(maxPrice)}</output>
                  </div>
                  <SortSelect sort={sort} setSort={setSort} className="catalog-sort--mobile" />
                  <button type="button" className="text-link" onClick={resetFilters}>Reset filter</button>
                </div>
              </aside>
            </>
          )}
          <div className="catalog-results">
            <div className="catalog-meta">
              <span role="status">{matches.length} template</span><span>Harga demo</span>
            </div>
            {matches.length > 0 ? (
              <div className="template-grid">{matches.map((template) => <TemplateCard key={template.slug} template={template} />)}</div>
            ) : noFavorites ? (
              <div className="empty-state">
                <p>Belum ada template favorit.</p>
                <Link href="/template" className="button button--outline">Jelajahi template</Link>
              </div>
            ) : (
              <div className="empty-state"><p>Belum ada template yang cocok.</p><button type="button" className="button button--outline" onClick={resetFilters}>Reset filter</button></div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
