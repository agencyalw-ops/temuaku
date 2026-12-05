import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { TryOnEditor } from "@/components/try-on-editor";
import { getTemplate } from "@/lib/catalog";
import { toTemplateCard } from "@/lib/templates";

export const metadata = { title: "Coba Edit Template", robots: { index: false } };

export default function TryOnPage({ params }) {
  return (
    <Suspense fallback={
      <main className="shell text-page">
        <h1 className="serif-heading">Coba Edit</h1>
        <p role="status">Menyiapkan editor…</p>
      </main>
    }>
      <TryOnContent params={params} />
    </Suspense>
  );
}

async function TryOnContent({ params }) {
  await connection();
  const { slug } = await params;
  let detail;
  try {
    detail = await getTemplate(slug);
  } catch {
    return <Unavailable slug={slug} message="Coba edit sedang tidak tersedia. Coba lagi beberapa saat lagi." />;
  }
  if (!detail) notFound();
  if (!Array.isArray(detail.fields)) return <Unavailable slug={slug} message="Coba edit belum tersedia untuk template ini." />;
  return <TryOnEditor template={toTemplateCard(detail)} fields={detail.fields} />;
}

function Unavailable({ slug, message }) {
  return (
    <main className="shell text-page">
      <h1 className="serif-heading">Coba Edit</h1>
      <p role="status">{message}</p>
      <Link className="button button--outline" href={`/template/${slug}`}>Kembali ke detail template</Link>
    </main>
  );
}
