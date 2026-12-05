import { Suspense } from "react";
import { RefundDetail } from "@/components/order-detail";

export const metadata = { title: "Detail Refund", robots: { index: false } };

async function Content({ params }) {
  const { id } = await params;
  return <RefundDetail key={id} refundId={id} />;
}

export default function RefundPage({ params }) {
  return <Suspense fallback={<p className="shell text-page" role="status">Memuat refund…</p>}><Content params={params} /></Suspense>;
}
