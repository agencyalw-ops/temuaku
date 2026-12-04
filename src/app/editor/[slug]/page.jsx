import { Suspense } from "react";
import { notFound } from "next/navigation";
import { InvitationEditor } from "@/components/invitation-editor";
import { findTemplate, templates } from "@/lib/templates";

export const metadata = { title: "Editor Undangan" };

export function generateStaticParams() {
  return templates.map(({ slug }) => ({ slug }));
}

export default function EditorPage({ params }) {
  return (
    <Suspense fallback={
      <main className="shell text-page">
        <h1 className="serif-heading">Edit Undangan</h1>
        <p role="status">Menyiapkan editor…</p>
      </main>
    }>
      <EditorContent params={params} />
    </Suspense>
  );
}

async function EditorContent({ params }) {
  const template = findTemplate((await params).slug);
  if (!template) notFound();
  return <InvitationEditor template={template} />;
}
