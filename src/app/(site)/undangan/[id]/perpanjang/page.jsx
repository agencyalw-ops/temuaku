import { Suspense } from "react";
import { ExtensionCheckout } from "@/components/extension";

export const metadata = { title: "Perpanjang Undangan", robots: { index: false } };

async function Content({ params }) {
  const { id } = await params;
  return <ExtensionCheckout key={id} invitationId={id} />;
}

export default function ExtensionPage({ params }) {
  return <Suspense fallback={<p className="shell text-page" role="status">Memuat…</p>}><Content params={params} /></Suspense>;
}
