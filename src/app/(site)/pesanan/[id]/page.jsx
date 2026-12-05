import { Suspense } from "react";
import { OrderDetail } from "@/components/order-detail";

export const metadata = { title: "Detail Pesanan", robots: { index: false } };

async function Content({ params }) {
  const { id } = await params;
  return <OrderDetail key={id} orderId={id} />;
}

export default function OrderPage({ params }) {
  return <Suspense fallback={<p className="shell text-page" role="status">Memuat pesanan…</p>}><Content params={params} /></Suspense>;
}
