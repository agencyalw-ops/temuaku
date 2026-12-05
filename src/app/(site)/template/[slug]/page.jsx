import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Check, CirclePlay, PenLine } from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { ShareButton } from "@/components/share-button";
import { BundlePicker, TemplateDetailGallery } from "@/components/template-detail";
import { getTemplate } from "@/lib/catalog";
import { formatPrice, toTemplateCard } from "@/lib/templates";

const componentLabels = {
  opening: "Sampul & salam pembuka", countdown: "Hitung mundur acara", gallery: "Galeri foto",
  music_player: "Musik latar", google_maps: "Peta lokasi", animations: "Animasi halus",
};

export async function generateMetadata({ params }) {
  try {
    const template = await getTemplate((await params).slug);
    return template ? { title: template.name, description: template.description } : { title: "Template tidak ditemukan" };
  } catch {
    return { title: "Template" };
  }
}

export default function TemplatePage({ params }) {
  return (
    <section className="shell detail-page">
      <Suspense fallback={<p role="status">Menyiapkan detail template…</p>}>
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
  const template = toTemplateCard(detail);
  const features = detail.components.map((name) => componentLabels[name]).filter(Boolean);

  return (
    <>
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
          {template.description && <p>{template.description}</p>}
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
          <BundlePicker template={template} bundles={detail.bundles} />
        </div>
      </div>
    </>
  );
}
