import { Suspense } from "react";
import { notFound } from "next/navigation";
import { InvitationPreview } from "@/components/invitation-preview";
import { findTemplate, templates } from "@/lib/templates";

export const metadata = { title: "Pratinjau Undangan" };

export function generateStaticParams() {
  return templates.map(({ slug }) => ({ slug }));
}

export default function PreviewPage({ params }) {
  return (
    <Suspense fallback={
      <main className="shell text-page">
        <h1 className="serif-heading">Pratinjau Undangan</h1>
        <p role="status">Menyiapkan pratinjau…</p>
      </main>
    }>
      <PreviewContent params={params} />
    </Suspense>
  );
}

async function PreviewContent({ params }) {
  const template = findTemplate((await params).slug);
  if (!template) notFound();
  return <InvitationPreview template={template} />;
}
