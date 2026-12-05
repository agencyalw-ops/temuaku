import { Suspense } from "react";
import { OwnerPreview } from "@/components/invitation-preview";

export const metadata = { title: "Pratinjau Undangan", robots: { index: false } };

async function Content({ params }) {
  const { id } = await params;
  return <OwnerPreview key={id} invitationId={id} />;
}

export default function OwnerPreviewPage({ params }) {
  return <Suspense fallback={<p className="shell text-page" role="status">Menyiapkan pratinjau…</p>}><Content params={params} /></Suspense>;
}
