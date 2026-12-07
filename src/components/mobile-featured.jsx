import { MediaImage } from "@/components/media-image";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, Eye } from "lucide-react";
import { getMobileFeatured } from "@/lib/catalog";
import { formatPrice } from "@/lib/templates";

// Mobile Page System PRD §3: "Template Unggulan", 0–3 templates picked in the admin app, shown after The Collection
// on the mobile homepage only. Real catalog data only: an empty list or an unavailable API hides the section.
export async function MobileFeaturedSection() {
  await connection();
  let featured = null;
  try {
    featured = await getMobileFeatured();
  } catch {
    return null;
  }
  const items = (featured?.items ?? []).slice(0, 3);
  if (!items.length) return null;
  return (
    <section className="shell mobile-featured" aria-labelledby="mobile-featured-title">
      <div className="mobile-featured__heading">
        <h2 id="mobile-featured-title">Template Unggulan</h2>
        <Link className="text-link" href="/template">Lihat Semua Template</Link>
      </div>
      <ul className="mobile-featured__list">
        {items.map((item) => <MobileFeaturedCard key={item.id} item={item} />)}
      </ul>
    </section>
  );
}

function MobileFeaturedCard({ item }) {
  const href = `/template/${encodeURIComponent(item.slug)}`;
  return (
    <li className="mobile-featured-card">
      <Link className="mobile-featured-card__thumb" href={href} tabIndex={-1} aria-hidden="true">
        {item.thumbnailUrl && <MediaImage src={item.thumbnailUrl} alt="" fill sizes="92px" unoptimized />}
      </Link>
      <div className="mobile-featured-card__body">
        <h3><Link href={href}>{item.name}</Link></h3>
        {item.category?.name && <p className="mobile-featured-card__category">{item.category.name}</p>}
        {item.startingPrice && <p className="mobile-featured-card__price">Mulai <strong>{formatPrice(item.startingPrice)}</strong></p>}
        <div className="mobile-featured-card__actions">
          <Link className="mobile-featured-card__link" href={href}>Detail <ArrowRight size={14} aria-hidden="true" /></Link>
          <Link className="mobile-featured-card__link" href={`${href}/preview`} aria-label={`Preview ${item.name}`}><Eye size={14} aria-hidden="true" /> Preview</Link>
        </div>
      </div>
    </li>
  );
}

export function MobileFeaturedSkeleton() {
  return (
    <div className="shell mobile-featured" aria-busy="true">
      <p className="sr-only" role="status">Memuat template unggulan…</p>
      <div className="mobile-featured__list" aria-hidden="true">
        {[0, 1, 2].map((index) => <div key={index} className="mobile-featured-card mobile-featured-card--skeleton"><span /><span /></div>)}
      </div>
    </div>
  );
}
