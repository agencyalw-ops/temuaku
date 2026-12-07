import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { TemplateDemoPreview } from "@/components/invitation-preview";
import { demoPreviewUrl, getTemplate } from "@/lib/catalog";
import { toTemplateCard } from "@/lib/templates";

export const metadata = { title: "Pratinjau Template", robots: { index: false, follow: true } };

export default function PreviewPage({ params }) {
  return (
    <Suspense fallback={
      <main className="shell text-page">
        <h1 className="serif-heading">Pratinjau Template</h1>
        <p role="status">Menyiapkan pratinjau…</p>
      </main>
    }>
      <PreviewContent params={params} />
    </Suspense>
  );
}

async function PreviewContent({ params }) {
  await connection();
  const { slug } = await params;
  let detail;
  try {
    detail = await getTemplate(slug);
  } catch {
    return (
      <main className="shell text-page">
        <h1 className="serif-heading">Pratinjau Template</h1>
        <p role="status">Pratinjau sedang tidak tersedia. Coba lagi beberapa saat lagi.</p>
        <Link className="button button--outline" href="/template">Kembali ke katalog</Link>
      </main>
    );
  }
  if (!detail) notFound();
  return <TemplateDemoPreview template={toTemplateCard(detail)} src={demoPreviewUrl(detail.slug)} />;
}
