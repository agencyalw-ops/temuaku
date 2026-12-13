import Link from "next/link";
import { notFound } from "next/navigation";
import { FinalCTA, HowItWorks } from "@/components/landing-sections";
import { breadcrumbs, jsonLd, pageMetadata } from "@/lib/seo";
import { findLocalPage, visibleLocalPages } from "@/lib/wilayah.mjs";

// Local pages (SEO PRD V3.1 §8): only pages that passed review exist in a production build; any other region path,
// a draft included, answers 404 (no redirect of unknown regions to the home page). In `next dev` drafts render with
// noindex so the owner can review them.
// The whole page is static, and an unlisted path must finish rendering before the response starts, so notFound()
// answers with a real 404 status instead of a streamed App Shell with status 200.
export const ensureStatic = "navigation";

export function generateStaticParams() {
  const pages = visibleLocalPages();
  // cacheComponents needs at least one param to prerender; a path no page uses answers 404 below.
  if (!pages.length) return [{ provinsi: "-", kota: "-" }];
  return pages.map((page) => ({ provinsi: page.regency.province.slug, kota: page.regency.slug }));
}

export async function generateMetadata({ params }) {
  const { provinsi, kota } = await params;
  const page = findLocalPage(provinsi, kota);
  if (!page) return { title: "Halaman tidak ditemukan", robots: { index: false, follow: true } };
  return pageMetadata({ title: page.title, description: page.description, path: page.path, index: page.live });
}

export default async function LocalPage({ params }) {
  const { provinsi, kota } = await params;
  const page = findLocalPage(provinsi, kota);
  if (!page) notFound();
  const trail = [{ name: "Beranda", path: "/" }, { name: "Wilayah Layanan", path: "/wilayah" }, { name: page.regency.name, path: page.path }];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbs(trail))} />
      <section className="shell text-page region-page">
        {!page.live && <p className="region-page__draft" role="note">Draft ({page.status}) — belum terbit, hanya tampil di mode pengembangan.</p>}
        <p className="eyebrow"><Link href="/wilayah">Wilayah layanan</Link> · {page.regency.province.name}</p>
        <h1 className="serif-heading">{page.h1}</h1>
        <p>Temuaku melayani undangan pernikahan digital secara online. Pilih desain di katalog, isi detail acara, lalu bagikan link undangan kepada tamu.</p>
        {page.sections.map((section) => (
          <div key={section.heading} className="region-page__section">
            <h2 className="region-page__heading">{section.heading}</h2>
            {section.paragraphs.map((text) => <p key={text}>{text}</p>)}
          </div>
        ))}
        <div className="region-page__actions">
          <Link href="/template" className="button button--forest">Lihat katalog template</Link>
          <Link href="/faq" className="button button--outline">Baca FAQ</Link>
        </div>
      </section>
      <HowItWorks />
      <FinalCTA />
    </>
  );
}
