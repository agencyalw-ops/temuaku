import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Checkout } from "@/components/checkout";
import { getTemplate } from "@/lib/catalog";
import { toTemplateCard } from "@/lib/templates";

export const metadata = { title: "Checkout", robots: { index: false } };

async function CheckoutContent({ searchParams }) {
  await connection();
  const { template: slug, paket } = await searchParams;
  let detail = null;
  let failed = false;
  try {
    detail = typeof slug === "string" ? await getTemplate(slug) : null;
  } catch {
    failed = true;
  }
  if (!detail) {
    return (
      <main className="shell text-page">
        <h1 className="serif-heading">Checkout</h1>
        <p role="status">{failed ? "Checkout sedang tidak tersedia. Coba lagi beberapa saat lagi." : "Template tidak ditemukan atau sudah tidak dijual."}</p>
        <Link className="button button--outline" href="/template">Lihat katalog</Link>
      </main>
    );
  }
  return <Checkout template={toTemplateCard(detail)} bundles={detail.bundles} initialBundle={typeof paket === "string" ? paket : ""} />;
}

export default function CheckoutPage({ searchParams }) {
  return (
    <Suspense fallback={<p className="shell text-page" role="status">Menyiapkan checkout…</p>}>
      <CheckoutContent searchParams={searchParams} />
    </Suspense>
  );
}
