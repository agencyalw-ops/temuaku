import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Checkout } from "@/components/checkout";
import { WhatsAppOrder } from "@/components/whatsapp-order";
import { getOrderSettings, getTemplate } from "@/lib/catalog";
import { orderChannels } from "@/lib/order";
import { toTemplateCard } from "@/lib/templates";

export const metadata = { title: "Checkout", robots: { index: false } };

async function CheckoutContent({ searchParams }) {
  await connection();
  const { template: slug, paket, item } = await searchParams;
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
  // Admin-assisted ordering (PRD v1.4): the website checkout is closed, so old links and bookmarks land on WhatsApp.
  const orderSettings = await getOrderSettings();
  if (!orderChannels(orderSettings).website) {
    const bundle = detail.bundles.find((item) => item.id === paket) ?? detail.bundles[0];
    return (
      <main className="shell text-page">
        <h1 className="serif-heading">Pesan lewat WhatsApp</h1>
        <p>Saat ini pemesanan dan pembuatan undangan dibantu admin. Kirim pesan berikut, lalu admin akan mengirim cara pembayaran.</p>
        {bundle
          ? <WhatsAppOrder settings={orderSettings} template={{ id: detail.id, name: detail.name, slug: detail.slug }}
              bundle={{ id: bundle.id, name: bundle.name, price: bundle.price, durationDays: bundle.durationDays, maxPhotos: bundle.maxPhotos }} />
          : <p role="status">Paket untuk template ini belum tersedia.</p>}
        <Link className="button button--outline" href={`/template/${detail.slug}`}>Kembali ke template</Link>
      </main>
    );
  }
  // item: the cart line this checkout comes from (validated by the backend: owner, same template and bundle).
  const cartItemId = typeof item === "string" && /^[0-9a-f-]{36}$/i.test(item) ? item : null;
  return <Checkout template={toTemplateCard(detail)} bundles={detail.bundles} initialBundle={typeof paket === "string" ? paket : ""} cartItemId={cartItemId} />;
}

export default function CheckoutPage({ searchParams }) {
  return (
    <Suspense fallback={<p className="shell text-page" role="status">Menyiapkan checkout…</p>}>
      <CheckoutContent searchParams={searchParams} />
    </Suspense>
  );
}
