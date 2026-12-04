import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, CirclePlay } from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { ShareButton } from "@/components/share-button";
import { TemplateDetailGallery } from "@/components/template-detail";
import { findTemplate, formatPrice, templates } from "@/lib/templates";

const features = ["Sampul & salam pembuka", "Profil mempelai", "Tanggal & lokasi acara", "Galeri foto", "Musik latar", "Pesan untuk tamu"];

export function generateStaticParams() {
  return templates.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const template = findTemplate((await params).slug);
  if (!template) notFound();
  return { title: template.name, description: template.description };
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
  const template = findTemplate((await params).slug);
  if (!template) notFound();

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
          <p className="eyebrow">{template.category} · {template.occasion}</p>
          <h1 className="serif-heading">{template.name}</h1>
          <div className="detail-price"><strong>{formatPrice(template.price)}</strong><span>Harga demo</span></div>
        </div>
        <TemplateDetailGallery template={template} />
        <div className="detail-copy">
          <p>{template.description}</p>
          <h2>Fitur Template</h2>
          <ul className="feature-list">
            {features.map((feature) => <li key={feature}><Check size={17} aria-hidden="true" />{feature}</li>)}
          </ul>
          <div className="detail-actions">
            <Link className="button button--outline" href={`/template/${template.slug}/preview`}><CirclePlay size={18} />Lihat Preview</Link>
            <Link className="button button--forest" href={`/editor/${template.slug}`}>Gunakan Template</Link>
          </div>
        </div>
      </div>
    </>
  );
}
