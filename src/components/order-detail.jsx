"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowLeftRight, Printer, RefreshCw, RotateCcw, ShoppingBag, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { apiFetch, errorMessage, newIdempotencyKey, useApi } from "@/lib/api";
import { formatDateTime, formatPrice } from "@/lib/templates";
import { useSession } from "@/lib/supabase";
import { SignInRequired } from "./account";
import { changePaymentMethod, payOrder, VerificationNotice } from "./checkout";

export const orderStatusLabels = {
  PENDING: "Menunggu pembayaran", PAID: "Lunas", FAILED: "Gagal", EXPIRED: "Kedaluwarsa", CANCELLED: "Dibatalkan", REFUNDED: "Direfund",
};
export const refundStatusLabels = {
  REQUESTED: "Diajukan", APPROVED: "Disetujui", PROCESSING: "Diproses", COMPLETED: "Selesai", REJECTED: "Ditolak", FAILED: "Gagal",
};
const badge = (status) => ({ PAID: "active", COMPLETED: "active", PENDING: "draft", REQUESTED: "draft", APPROVED: "draft", PROCESSING: "draft" }[status] ?? "muted");

export function StatusBadge({ status, labels }) {
  return <span className={`status-badge status-badge--${badge(status)}`}>{labels[status] ?? status}</span>;
}

function Invoice({ orderId }) {
  const { data, error, loading, reload } = useApi(`orders/${orderId}/invoice`);
  if (loading) return <p role="status">Memuat invoice…</p>;
  if (error) return <p className="field-error">{errorMessage(error)} <button type="button" className="text-link" onClick={reload}>Coba lagi</button></p>;
  if (!data) return null;
  return (
    <section className="editor-panel invoice" aria-labelledby="invoice-title">
      <div className="invoice__head">
        <h2 id="invoice-title">Invoice {data.number}</h2>
        <button type="button" className="button button--outline" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Cetak</button>
      </div>
      <p>{data.seller} · diterbitkan {formatDateTime(data.issuedAt)}</p>
      <p>Untuk: {data.customer.name || data.customer.email} ({data.customer.email})</p>
      <dl className="summary-list">
        {data.items.map((item) => <div key={item.description}><dt>{item.description}</dt><dd>{formatPrice(item.amount)}</dd></div>)}
        {data.discount !== "0" && <div><dt>Diskon</dt><dd>−{formatPrice(data.discount)}</dd></div>}
        <div className="summary-list__total"><dt>Total</dt><dd>{formatPrice(data.total)}</dd></div>
      </dl>
      <p className="field-hint">Dibayar via {data.payment.method ?? "Midtrans"} · {formatDateTime(data.payment.verifiedAt)} · ID transaksi {data.payment.transactionId ?? "-"}</p>
    </section>
  );
}

function RefundRequest({ order, onDone }) {
  const { data: quote, error, loading, reload } = useApi(`orders/${order.id}/refund/quote`);
  const { session } = useSession();
  const [reason, setReason] = useState("");
  const [key] = useState(() => newIdempotencyKey("refund"));
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const text = reason.trim();
    if (text.length < 10) {
      setFailure({ message: "Jelaskan alasan refund minimal 10 karakter.", local: true });
      return;
    }
    if (!window.confirm(`Ajukan refund ${formatPrice(quote.eligibleAmount)}? Undangan tidak dapat disunting selama refund diproses.`)) return;
    setBusy(true);
    setFailure(null);
    try {
      await apiFetch(`orders/${order.id}/refunds`, { method: "POST", idempotencyKey: key, body: { reason: text, idempotencyKey: key } });
      onDone();
    } catch (caught) {
      setFailure(caught);
      reload();
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p role="status">Memeriksa kelayakan refund…</p>;
  if (error) return <p className="field-error">{errorMessage(error)}</p>;
  if (!quote) return null;
  if (!quote.eligible) return <p className="field-hint">Refund tidak tersedia: {quote.message}</p>;
  return (
    <form className="editor-fields" onSubmit={submit} noValidate>
      <p>Refund yang dapat diajukan: <strong>{formatPrice(quote.eligibleAmount)}</strong> ({quote.percentage}% dari {formatPrice(quote.paidAmount)}, dibulatkan ke bawah per {formatPrice(quote.roundingUnit)}). Keputusan akhir ada di admin.</p>
      <label className="editor-field">
        Alasan refund
        <textarea rows={4} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} aria-invalid={Boolean(failure?.local)} />
      </label>
      {failure?.code === "EMAIL_NOT_VERIFIED" ? <VerificationNotice email={session?.user?.email} />
        : failure && <p className="field-error" role="alert">{failure.local ? failure.message : errorMessage(failure)}</p>}
      <button type="submit" className="button button--outline" disabled={busy}>{busy ? "Mengirim…" : "Ajukan refund"}</button>
    </form>
  );
}

// "Bayar ulang" (Payment Recovery & Cart PRD v1.1 §4): a closed purchase restarts as a new order with a new payment
// session; the old order stays in the history. The backend rechecks price and voucher; a different total is shown
// here and must be confirmed before anything is created.
function RetryOrder({ order }) {
  const router = useRouter();
  const { session } = useSession();
  const [state, setState] = useState({ busy: false, error: null, change: null });

  async function retry() {
    if (state.busy) return;
    const expectedAmount = state.change?.amount ?? order.amount;
    setState((current) => ({ ...current, busy: true, error: null }));
    let created = null;
    try {
      const key = newIdempotencyKey("retry");
      const { data } = await apiFetch(`orders/${order.id}/retry`, { method: "POST", idempotencyKey: key, body: { expectedAmount, idempotencyKey: key } });
      created = data;
      const result = await payOrder(data.id, newIdempotencyKey("pay"));
      if (!result.redirected) router.push(`/pesanan/${data.id}`);
    } catch (caught) {
      if (created) {
        router.push(`/pesanan/${created.id}?bayar=gagal`);
        return;
      }
      if (caught?.code === "PRICE_CHANGED" && caught.fields?.amount) setState({ busy: false, error: null, change: caught.fields });
      else setState((current) => ({ ...current, busy: false, error: caught }));
    }
  }

  if (order.retry?.orderId) {
    return <p>Pesanan ini sudah dibayar ulang. <Link href={`/pesanan/${order.retry.orderId}`}>Lihat pesanan baru</Link>.</p>;
  }
  if (!order.retry?.eligible) {
    return <p>Pesanan ini tidak dapat dibayar lagi. <Link href="/template">Buat pesanan baru</Link>.</p>;
  }
  const { change } = state;
  return (
    <div className="editor-fields">
      <p>Pesanan ini tidak dapat dibayar lagi. Bayar ulang membuat pesanan baru untuk template dan paket yang sama; harga dan voucher dicek ulang.</p>
      {change && (
        <div className="notice-box" role="status">
          <span>
            Harga berubah: total sebelumnya {formatPrice(change.previousAmount ?? order.amount)}, sekarang <strong>{formatPrice(change.amount)}</strong>.
            {change.voucherDropped && " Voucher sebelumnya sudah tidak berlaku."}
          </span>
        </div>
      )}
      {state.error?.code === "EMAIL_NOT_VERIFIED" ? <VerificationNotice email={session?.user?.email} />
        : state.error && (
          <p className="field-error" role="alert">
            {errorMessage(state.error)}{" "}
            {state.error.code === "LIMIT_REACHED" && <Link href="/dashboard?view=cart">Lihat keranjang</Link>}
            {state.error.code === "PAYMENT_ACTIVE" && state.error.fields?.orderId && <Link href={`/pesanan/${state.error.fields.orderId}`}>Lanjutkan pembayaran yang berjalan</Link>}
            {state.error.code === "NOT_ELIGIBLE" && <Link href="/template">Lihat template lain</Link>}
          </p>
        )}
      <div className="detail-actions">
        <button type="button" className="button button--forest" onClick={retry} disabled={state.busy}>
          <RotateCcw size={16} aria-hidden="true" />{" "}
          {state.busy ? "Menyiapkan pembayaran…" : change ? `Bayar ulang ${formatPrice(change.amount)}` : "Bayar ulang"}
        </button>
        <Link className="button button--outline" href="/dashboard?view=cart"><ShoppingBag size={16} aria-hidden="true" /> Kembali ke keranjang</Link>
      </div>
    </div>
  );
}

export function OrderDetail({ orderId }) {
  const params = useSearchParams();
  const { status, session } = useSession();
  const { data: order, error, loading, reload, setData } = useApi(`orders/${orderId}`);
  const [checking, setChecking] = useState(false);
  const [payment, setPayment] = useState({ busy: false, error: params.get("bayar") === "gagal" ? { message: "Sesi pembayaran belum berhasil dibuat. Coba lagi." } : null });
  const [payKey] = useState(() => newIdempotencyKey("pay"));
  const refreshed = useRef(false);

  async function refreshStatus() {
    setChecking(true);
    try {
      await apiFetch(`orders/${orderId}/payment/refresh`, { method: "POST" });
    } catch {
      // The order is reloaded below either way; the status shown always comes from the backend.
    } finally {
      setChecking(false);
      reload();
    }
  }

  // Returning from Snap: ask the backend to check Midtrans once, then show what it confirmed.
  useEffect(() => {
    if (order?.status === "PENDING" && !refreshed.current) {
      refreshed.current = true;
      refreshStatus();
    }
  });

  // Popup closed (paid, pending or not finished): ask the backend for the confirmed status.
  async function present(start, busy) {
    setPayment({ busy, error: null });
    try {
      const result = await start();
      if (result.redirected) return;
      setPayment({ busy: false, error: null });
      if (result.paid) reload();
      else await refreshStatus();
    } catch (caught) {
      setPayment({ busy: false, error: caught });
      reload();
    }
  }
  const pay = () => present(() => payOrder(orderId, payKey), "pay");
  const change = () => {
    if (!window.confirm("Ganti metode pembayaran? Instruksi pembayaran yang lama (nomor VA, kode QR, atau kode bayar) akan dibatalkan dan tidak bisa dipakai lagi.")) return;
    present(() => changePaymentMethod(orderId), "change");
  };
  async function cancelOrder() {
    if (!window.confirm("Batalkan pesanan ini? Instruksi pembayaran yang sudah dibuat (nomor VA, kode QR, atau kode bayar) ikut dibatalkan. Voucher yang dipakai bisa digunakan lagi.")) return;
    setPayment({ busy: "cancel", error: null });
    try {
      await apiFetch(`orders/${orderId}/cancel`, { method: "POST" });
      setPayment({ busy: false, error: null });
    } catch (caught) {
      setPayment({ busy: false, error: caught });
    } finally {
      reload();
    }
  }
  // A method was already chosen in Snap (the transaction exists at Midtrans and is waiting for payment).
  const methodChosen = Boolean(order?.payment?.attempt?.gatewayStatus) && order?.payment?.attempt?.status === "OPEN";

  if (status !== "signed-in" && status !== "loading") return <SignInRequired />;
  if (error) {
    return <main className="shell text-page"><p role="alert">{errorMessage(error)}</p><Link className="button button--outline" href="/dashboard?view=orders">Kembali ke pesanan</Link></main>;
  }
  if (loading && !order) return <main className="shell text-page"><p role="status">Memuat pesanan…</p></main>;
  if (!order) return null;

  return (
    <main className="shell order-page">
      <Link className="back-link" href="/dashboard?view=orders"><ArrowLeft size={21} aria-hidden="true" /><span>Pesanan saya</span></Link>
      <header className="workspace-heading">
        <div>
          <p className="eyebrow">{order.type === "EXTENSION" ? "Perpanjangan" : "Pembelian"} · {order.reference}</p>
          <h1 className="serif-heading">{order.templateName}</h1>
          <p>Paket {order.bundleName} · dibuat {formatDateTime(order.createdAt)}</p>
          {order.retry?.retryOfOrderId && <p className="field-hint">Bayar ulang dari <Link href={`/pesanan/${order.retry.retryOfOrderId}`}>pesanan sebelumnya</Link>.</p>}
        </div>
        <StatusBadge status={order.status} labels={orderStatusLabels} />
      </header>
      <div className="order-layout">
        <section className="editor-panel" aria-label="Ringkasan pembayaran">
          <dl className="summary-list">
            <div><dt>Harga</dt><dd>{formatPrice(order.price)}</dd></div>
            {order.discount !== "0" && <div><dt>Diskon</dt><dd>−{formatPrice(order.discount)}</dd></div>}
            <div className="summary-list__total"><dt>Total</dt><dd>{formatPrice(order.amount)}</dd></div>
          </dl>
          {order.status === "PENDING" && (
            <div className="editor-fields">
              <p role="status">{checking ? "Memeriksa status pembayaran…" : "Pembayaran belum terverifikasi. Jika Anda sudah membayar, status akan diperbarui otomatis setelah Midtrans mengonfirmasi."}</p>
              {order.payment.attempt?.expiresAt && <p className="field-hint">Bayar sebelum {formatDateTime(order.payment.attempt.expiresAt)}.</p>}
              {payment.error?.code === "EMAIL_NOT_VERIFIED" ? <VerificationNotice email={session?.user?.email} />
                : payment.error && <p className="field-error" role="alert">{errorMessage(payment.error) || payment.error.message}</p>}
              <div className="detail-actions">
                <button type="button" className="button button--forest" onClick={pay} disabled={Boolean(payment.busy)}>
                  {payment.busy === "pay" ? "Membuka pembayaran…" : methodChosen ? "Lihat instruksi pembayaran" : "Lanjutkan pembayaran"}
                </button>
                {methodChosen && (
                  <button type="button" className="button button--outline" onClick={change} disabled={Boolean(payment.busy)}>
                    <ArrowLeftRight size={16} aria-hidden="true" /> {payment.busy === "change" ? "Mengganti metode…" : "Ganti metode pembayaran"}
                  </button>
                )}
                <button type="button" className="button button--outline" onClick={refreshStatus} disabled={checking}><RefreshCw size={16} aria-hidden="true" /> Cek status</button>
                <button type="button" className="button button--outline order-cancel" onClick={cancelOrder} disabled={Boolean(payment.busy)}>
                  <XCircle size={16} aria-hidden="true" /> {payment.busy === "cancel" ? "Membatalkan…" : "Batalkan pesanan"}
                </button>
              </div>
            </div>
          )}
          {order.status === "PAID" && (
            <div className="editor-fields">
              <p role="status">Pembayaran terverifikasi {formatDateTime(order.paidAt)}.</p>
              {order.type === "EXTENSION" && order.extension && <p>Masa aktif diperpanjang hingga {formatDateTime(order.extension.newExpiredAt)}.</p>}
              {order.type === "EXTENSION" && !order.extension && <p className="field-hint">Perpanjangan sedang ditinjau admin.</p>}
              {order.invitation && order.invitation.status !== "PURGED" && order.invitation.status !== "REVOKED" && (
                <Link className="button button--forest" href={`/editor/${order.invitation.id}`}>Buka editor undangan</Link>
              )}
            </div>
          )}
          {["FAILED", "EXPIRED", "CANCELLED"].includes(order.status) && <RetryOrder key={order.id} order={order} />}
        </section>
        {order.invoiceAvailable && <Invoice orderId={order.id} />}
        <section id="refund" className="editor-panel" aria-labelledby="refund-title">
          <h2 id="refund-title">Refund</h2>
          {order.refunds.length > 0 && (
            <ul className="history-list">
              {order.refunds.map((refund) => (
                <li key={refund.id}>
                  <Link href={`/refund/${refund.id}`}>{formatPrice(refund.approvedAmount ?? refund.requestedAmount)}</Link>
                  <StatusBadge status={refund.status} labels={refundStatusLabels} /> <span>{formatDateTime(refund.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
          {order.status === "PAID" && <RefundRequest order={order} onDone={() => { setData(null); reload(); }} />}
          {order.status !== "PAID" && order.refunds.length === 0 && <p className="field-hint">Refund hanya untuk pesanan yang sudah lunas.</p>}
        </section>
      </div>
    </main>
  );
}

export function RefundDetail({ refundId }) {
  const { status } = useSession();
  const { data, error, loading } = useApi(`refunds/${refundId}`);
  if (status !== "signed-in" && status !== "loading") return <SignInRequired />;
  if (error) return <main className="shell text-page"><p role="alert">{errorMessage(error)}</p></main>;
  if (loading || !data) return <main className="shell text-page"><p role="status">Memuat refund…</p></main>;
  return (
    <main className="shell order-page">
      <Link className="back-link" href="/dashboard?view=orders"><ArrowLeft size={21} aria-hidden="true" /><span>Pesanan saya</span></Link>
      <header className="workspace-heading">
        <div>
          <p className="eyebrow">Refund · {data.orderReference}</p>
          <h1 className="serif-heading">{data.templateName}</h1>
          <p>Paket {data.bundleName} · diajukan {formatDateTime(data.createdAt)}</p>
        </div>
        <StatusBadge status={data.status} labels={refundStatusLabels} />
      </header>
      <section className="editor-panel">
        <dl className="summary-list">
          <div><dt>Dibayar</dt><dd>{formatPrice(data.paidAmount)}</dd></div>
          <div><dt>Diajukan</dt><dd>{formatPrice(data.requestedAmount)}</dd></div>
          {data.approvedAmount && <div className="summary-list__total"><dt>Disetujui</dt><dd>{formatPrice(data.approvedAmount)}</dd></div>}
        </dl>
        <p><strong>Alasan:</strong> {data.reason}</p>
        {data.decisionNote && <p><strong>Catatan admin:</strong> {data.decisionNote}</p>}
        {data.processedAt && <p className="field-hint">Diproses {formatDateTime(data.processedAt)}.</p>}
      </section>
    </main>
  );
}
