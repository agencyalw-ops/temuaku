import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Check, CirclePlay, PenLine } from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { ShareButton } from "@/components/share-button";
import { BundlePicker, TemplateDetailGallery } from "@/components/template-detail";
import { getOrderSettings, getTemplate } from "@/lib/catalog";
import { absoluteUrl, breadcrumbs, jsonLd, pageMetadata, templateDescription } from "@/lib/seo";
import { formatPrice, toTemplateCard } from "@/lib/templates";
import { TemplateDetailSkeleton } from "@/components/skeletons";

const componentLabels = {
  opening: "Sampul & salam pembuka", countdown: "Hitung mundur acara", gallery: "Galeri foto",
  music_player: "Musik latar", google_maps: "Peta lokasi", animations: "Animasi halus",
};

// Title "Name – Undangan Pernikahan Style | Temuaku"; the description is the catalog text when it says more than the
// name, otherwise it is built from the visible facts (style, features, price). The share card uses the thumbnail.
// An unknown slug calls notFound() here: crawlers get the metadata before the response starts (htmlLimitedBots in
// next.config.ts), so they receive a real 404 status; browsers get the streamed noindex 404 page.
export async function generateMetadata({ params }) {
  let detail;
  try {
    detail = await getTemplate((await params).slug);
  } catch {
    return { title: "Template", robots: { index: false, follow: true } };
  }
  if (!detail) notFound();
  const style = detail.category?.name ? ` ${detail.category.name}` : "";
  const image = detail.thumbnailUrl ?? detail.previewImageUrl ?? detail.images?.[0]?.url;
  return pageMetadata({
    title: `${detail.name} – Undangan Pernikahan${style}`,
    description: templateDescription(detail),
    path: `/template/${detail.slug}`,
    ...(image && { image: { url: image, alt: `Desain undangan ${detail.name}` } }),
  });
}

// Product with one Offer per bundle at its real price (IDR); no ratings or reviews (there are none).
function templateJsonLd(detail) {
  const path = `/template/${detail.slug}`;
  const images = [detail.thumbnailUrl, ...(detail.images ?? []).map((image) => image.url)].filter(Boolean);
  return [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: detail.name,
      description: templateDescription(detail),
      url: absoluteUrl(path),
      ...(images.length && { image: [...new Set(images)] }),
      ...(detail.category?.name && { category: `Undangan pernikahan digital ${detail.category.name}` }),
      brand: { "@type": "Brand", name: "Temuaku" },
      offers: (detail.bundles ?? []).map((bundle) => ({
        "@type": "Offer",
        name: `Paket ${bundle.name}`,
        price: String(bundle.price),
        priceCurrency: "IDR",
        availability: "https://schema.org/InStock",
        url: absoluteUrl(path),
        seller: { "@type": "Organization", name: "Temuaku" },
      })),
    },
    breadcrumbs([{ name: "Beranda", path: "/" }, { name: "Katalog Template", path: "/template" }, { name: detail.name, path }]),
  ];
}

export default function TemplatePage({ params }) {
  return (
    <section className="shell detail-page">
      <Suspense fallback={<TemplateDetailSkeleton />}>
        <TemplateDetails params={params} />
      </Suspense>
    </section>
  );
}

async function TemplateDetails({ params }) {
  await connection();
  let detail;
  try {
    detail = await getTemplate((await params).slug);
  } catch {
    return (
      <div className="empty-state" role="status">
        <p>Detail template sedang tidak tersedia. Coba muat ulang beberapa saat lagi.</p>
        <Link className="button button--outline" href="/template">Kembali ke katalog</Link>
      </div>
    );
  }
  if (!detail) notFound();
  const orderSettings = await getOrderSettings();
  const template = toTemplateCard(detail);
  const features = detail.components.map((name) => componentLabels[name]).filter(Boolean);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(templateJsonLd(detail))} />
      <div className="detail-toolbar">
        <Link className="back-link" href="/template" aria-label="Kembali ke katalog">
          <ArrowLeft size={21} aria-hidden="true" /><span>Kembali ke katalog</span>
        </Link>
        <div className="detail-toolbar__actions">
          <FavoriteButton template={template} />
          <ShareButton title={template.name} href={`/template/${template.slug}`} />
        </div>
      </div>
      <div className="detail-layout">
        <div className="detail-intro">
          <p className="eyebrow">{template.category}</p>
          <h1 className="serif-heading">{template.name}</h1>
          <div className="detail-price"><strong>{formatPrice(template.price)}</strong><span>Harga mulai</span></div>
        </div>
        <TemplateDetailGallery template={template} images={detail.images} />
        <div className="detail-copy">
          <p>{templateDescription(detail)}</p>
          {features.length > 0 && <>
            <h2>Fitur Template</h2>
            <ul className="feature-list">
              {features.map((feature) => <li key={feature}><Check size={17} aria-hidden="true" />{feature}</li>)}
            </ul>
          </>}
          <div className="detail-actions">
            <Link className="button button--outline" href={`/template/${template.slug}/preview`}><CirclePlay size={18} />Lihat Preview</Link>
            {Array.isArray(detail.fields) && <Link className="button button--outline" href={`/template/${template.slug}/coba`}><PenLine size={18} />Coba Edit</Link>}
          </div>
          <BundlePicker template={template} bundles={detail.bundles} orderSettings={orderSettings} />
        </div>
      </div>
    </>
  );
}
