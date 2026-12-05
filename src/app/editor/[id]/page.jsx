import { Suspense } from "react";
import { InvitationEditor } from "@/components/invitation-editor";

export const metadata = { title: "Editor Undangan", robots: { index: false } };

async function EditorContent({ params }) {
  const { id } = await params;
  return <InvitationEditor key={id} invitationId={id} />;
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
