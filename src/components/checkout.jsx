"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, apiFetch, errorMessage, newIdempotencyKey } from "@/lib/api";
import { formatBytes, formatPrice } from "@/lib/templates";
import { openSnapPopup } from "@/lib/snap";
import { loadSupabase, useSession } from "@/lib/supabase";
import { InvitationCard } from "./invitation-card";
import { SignInRequired } from "./account";

// Shows the payable Snap session: a popup on this page when the backend sends Snap.js data, otherwise the Snap page.
// Payment success is never assumed here: the order page shows the status confirmed by the backend.
// Returns { paid } | { redirected } | { popup: "success" | "pending" | "error" | "closed" }.
async function presentPayment(data) {
  if (data.status === "PAID") return { paid: true };
  const attempt = data.attempt;
  if (!attempt?.redirectUrl) throw new ApiError(503, "PAYMENT_UNAVAILABLE", "Sesi pembayaran belum tersedia. Coba lagi sebentar.");
  if (attempt.snap && attempt.token) {
    try {
      return { popup: await openSnapPopup(attempt) };
    } catch {
      // Snap.js blocked or unavailable: the Snap page still works.
    }
  }
  window.location.assign(attempt.redirectUrl);
  return { redirected: true };
}

// Starts (or resumes) the Snap session of an order.
export async function payOrder(orderId, idempotencyKey) {
  const { data } = await apiFetch(`orders/${orderId}/payment`, { method: "POST", body: { idempotencyKey } });
  return presentPayment(data);
}

// "Ganti metode pembayaran": the backend cancels the pending transaction at Midtrans and opens a new Snap session.
export async function changePaymentMethod(orderId) {
  const { data } = await apiFetch(`orders/${orderId}/payment/change`, { method: "POST" });
  return presentPayment(data);
}

export function VerificationNotice({ email }) {
  const [state, setState] = useState("");
  async function resend() {
    setState("sending");
    try {
      const { error } = await (await loadSupabase()).auth.resend({ type: "signup", email });
      setState(error ? "failed" : "sent");
    } catch {
      setState("failed");
    }
  }
  return (
    <div className="notice-box" role="status">
      <p>Verifikasi email Anda terlebih dahulu sebelum membuat pesanan, membayar, menerbitkan, atau meminta refund.</p>
      {email && <button type="button" className="text-link" onClick={resend} disabled={state === "sending" || state === "sent"}>
        {state === "sent" ? "Email verifikasi terkirim." : state === "failed" ? "Gagal mengirim, coba lagi." : "Kirim ulang email verifikasi"}
      </button>}
    </div>
  );
}

export function Checkout({ template, bundles, initialBundle, cartItemId = null }) {
  const router = useRouter();
  const { status, session } = useSession();
  const [bundleId, setBundleId] = useState(bundles.some((item) => item.id === initialBundle) ? initialBundle : bundles[0]?.id ?? "");
  const [voucher, setVoucher] = useState("");
  const [applied, setApplied] = useState("");
  const [quote, setQuote] = useState({ key: null, data: null, error: null });
  const [intent, setIntent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const quoteKey = `${bundleId}|${applied}`;
  // From the cart: the line is linked only while the bundle chosen here is still the line's bundle.
  const fromCart = cartItemId && bundleId === initialBundle ? cartItemId : null;

  useEffect(() => {
    if (status !== "signed-in" || !bundleId) return undefined;
    const controller = new AbortController();
    apiFetch("checkout/quote", { method: "POST", signal: controller.signal,
      body: { templateId: template.id, bundleId, ...(applied && { voucherCode: applied }) } }).then(
      ({ data }) => setQuote({ key: quoteKey, data, error: null }),
      (failure) => { if (failure?.name !== "AbortError") setQuote({ key: quoteKey, data: null, error: failure }); },
    );
    return () => controller.abort();
  }, [status, bundleId, applied, template.id, quoteKey]);

  if (status !== "signed-in") return <SignInRequired />;
  const current = quote.key === quoteKey ? quote : { data: null, error: null };

  async function pay() {
    if (busy || !current.data) return;
    setBusy(true);
    setError(null);
    // One idempotency key per purchase intent (template + bundle + voucher); a retry reuses it.
    const key = intent?.quoteKey === quoteKey ? intent : { quoteKey, order: newIdempotencyKey("order"), payment: newIdempotencyKey("pay") };
    setIntent(key);
    let orderId = null;
    try {
      const { data: order } = await apiFetch("orders", { method: "POST", idempotencyKey: key.order,
        body: { templateId: template.id, bundleId, ...(applied && { voucherCode: applied }), ...(fromCart && { cartItemId: fromCart }), idempotencyKey: key.order } });
      orderId = order.id;
      const result = await payOrder(order.id, key.payment);
      // After the popup (paid, pending or closed) the order page shows the confirmed status and the next steps.
      if (!result.redirected) router.push(`/pesanan/${order.id}`);
    } catch (failure) {
      setError(failure);
      // The order exists; payment can be retried from the order page.
      if (orderId) router.push(`/pesanan/${orderId}?bayar=gagal`);
    } finally {
      setBusy(false);
    }
  }

  const bundle = bundles.find((item) => item.id === bundleId);
  const voucherError = current.error?.code === "INVALID_VOUCHER";

  return (
    <main className="shell checkout-page">
      {cartItemId
        ? <Link className="back-link" href="/dashboard?view=cart"><ArrowLeft size={21} aria-hidden="true" /><span>Kembali ke keranjang</span></Link>
        : <Link className="back-link" href={`/template/${template.slug}`}><ArrowLeft size={21} aria-hidden="true" /><span>Kembali ke template</span></Link>}
      <h1 className="serif-heading">Checkout</h1>
      <div className="checkout-layout">
        <div className="checkout-art"><InvitationCard template={template} /></div>
        <div className="editor-panel">
          <p className="eyebrow">{template.name}</p>
          <fieldset className="editor-fields" disabled={busy}>
            <legend className="sr-only">Paket</legend>
            {bundles.map((item) => (
              <label key={item.id} className="bundle-option" data-selected={item.id === bundleId}>
                <input type="radio" name="bundle" checked={item.id === bundleId} onChange={() => { setBundleId(item.id); setError(null); }} />
                <span className="bundle-option__head"><strong>{item.name}</strong><span>{formatPrice(item.price)}</span></span>
                <span className="bundle-option__copy">Aktif {item.durationDays} hari · {item.maxPhotos} foto · musik {formatBytes(item.maxMusicBytes)}</span>
              </label>
            ))}
            <form className="voucher-row" onSubmit={(event) => { event.preventDefault(); setApplied(voucher.trim().toUpperCase()); setError(null); }}>
              <label className="editor-field">
                Kode voucher (opsional)
                <input value={voucher} maxLength={40} onChange={(event) => setVoucher(event.target.value)} aria-invalid={voucherError} />
              </label>
              <button type="submit" className="button button--outline">Pakai</button>
            </form>
          </fieldset>
          {voucherError && <p className="field-error" role="alert">{current.error.message}</p>}
          {current.error && !voucherError && <p className="field-error" role="alert">{errorMessage(current.error)}</p>}
          {current.data ? (
            <dl className="summary-list">
              <div><dt>Harga paket</dt><dd>{formatPrice(current.data.price)}</dd></div>
              {current.data.discount !== "0" && <div><dt>Diskon {current.data.voucherCode}</dt><dd>−{formatPrice(current.data.discount)}</dd></div>}
              <div className="summary-list__total"><dt>Total</dt><dd>{formatPrice(current.data.amount)}</dd></div>
            </dl>
          ) : !current.error && <p role="status">Menghitung harga…</p>}
          {error?.code === "EMAIL_NOT_VERIFIED" ? <VerificationNotice email={session?.user?.email} />
            : error && (
              <p className="field-error" role="alert">
                {errorMessage(error)}{" "}
                {error.code === "LIMIT_REACHED" && <Link href="/dashboard?view=cart">Lihat keranjang</Link>}
                {error.code === "PAYMENT_ACTIVE" && error.fields?.orderId && <Link href={`/pesanan/${error.fields.orderId}`}>Lanjutkan pembayaran yang berjalan</Link>}
              </p>
            )}
          <button type="button" className="button button--forest" onClick={pay} disabled={busy || !current.data || !bundle}>
            {busy ? "Menyiapkan pembayaran…" : "Bayar dengan Midtrans"}
          </button>
          <p className="field-hint">Hak pakai aktif setelah pembayaran diverifikasi oleh sistem, bukan saat halaman pembayaran ditutup.</p>
        </div>
      </div>
    </main>
  );
}
