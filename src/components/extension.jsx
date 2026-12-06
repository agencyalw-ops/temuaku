"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { apiFetch, errorMessage, newIdempotencyKey, useApi } from "@/lib/api";
import { formatDateTime, formatPrice } from "@/lib/templates";
import { useSession } from "@/lib/supabase";
import { SignInRequired } from "./account";
import { payOrder, VerificationNotice } from "./checkout";

export function ExtensionCheckout({ invitationId }) {
  const router = useRouter();
  const { status, session } = useSession();
  const [voucher, setVoucher] = useState("");
  const [applied, setApplied] = useState("");
  const path = `invitations/${invitationId}/extension/quote${applied ? `?voucherCode=${encodeURIComponent(applied)}` : ""}`;
  const { data: quote, error, loading } = useApi(path);
  const [intent, setIntent] = useState(null);
  const [state, setState] = useState({ busy: false, error: null });

  if (status !== "signed-in" && status !== "loading") return <SignInRequired />;

  async function pay() {
    setState({ busy: true, error: null });
    const key = intent?.voucher === applied ? intent : { voucher: applied, order: newIdempotencyKey("ext"), payment: newIdempotencyKey("pay") };
    setIntent(key);
    try {
      let orderId = quote.pendingOrderId;
      if (!orderId) {
        const { data } = await apiFetch(`invitations/${invitationId}/extension/orders`, { method: "POST", idempotencyKey: key.order,
          body: { idempotencyKey: key.order, ...(applied && { voucherCode: applied }) } });
        orderId = data.id;
      }
      const result = await payOrder(orderId, key.payment);
      if (!result.redirected) router.push(`/pesanan/${orderId}`);
    } catch (caught) {
      if (caught?.code === "PAYMENT_PENDING" && caught.fields?.orderId) {
        router.push(`/pesanan/${caught.fields.orderId}`);
        return;
      }
      setState({ busy: false, error: caught });
    }
  }

  return (
    <main className="shell order-page">
      <Link className="back-link" href="/dashboard"><ArrowLeft size={21} aria-hidden="true" /><span>Dashboard</span></Link>
      <h1 className="serif-heading">Perpanjang Undangan</h1>
      <section className="editor-panel">
        {loading && !quote && <p role="status">Menghitung biaya perpanjangan…</p>}
        {error && <p className="field-error" role="alert">{errorMessage(error)}</p>}
        {quote && !quote.eligible && <p role="status">Perpanjangan tidak tersedia: {quote.message}</p>}
        {quote?.eligible && <>
          <dl className="summary-list">
            <div><dt>Durasi tambahan</dt><dd>{quote.durationDays} hari</dd></div>
            <div><dt>Perkiraan aktif hingga</dt><dd>{formatDateTime(quote.projectedExpiredAt)}</dd></div>
            <div><dt>Harga</dt><dd>{formatPrice(quote.price)}</dd></div>
            {quote.discount !== "0" && <div><dt>Diskon</dt><dd>−{formatPrice(quote.discount)}</dd></div>}
            <div className="summary-list__total"><dt>Total</dt><dd>{formatPrice(quote.amount)}</dd></div>
          </dl>
          <p className="field-hint">Masa aktif dihitung dari waktu pembayaran terverifikasi.{quote.republishRequired && " Setelah diperpanjang, terbitkan ulang undangan dari editor."}</p>
          {quote.pendingOrderId ? <p>Ada pesanan perpanjangan yang belum dibayar. <Link href={`/pesanan/${quote.pendingOrderId}`}>Lihat pesanan</Link>.</p> : (
            <form className="voucher-row" onSubmit={(event) => { event.preventDefault(); setApplied(voucher.trim().toUpperCase()); }}>
              <label className="editor-field">Kode voucher (opsional)<input value={voucher} maxLength={40} onChange={(event) => setVoucher(event.target.value)} /></label>
              <button type="submit" className="button button--outline">Pakai</button>
            </form>
          )}
          {state.error?.code === "EMAIL_NOT_VERIFIED" ? <VerificationNotice email={session?.user?.email} />
            : state.error && <p className="field-error" role="alert">{errorMessage(state.error)}</p>}
          <button type="button" className="button button--forest" onClick={pay} disabled={state.busy}>{state.busy ? "Menyiapkan pembayaran…" : "Bayar perpanjangan"}</button>
        </>}
      </section>
    </main>
  );
}
