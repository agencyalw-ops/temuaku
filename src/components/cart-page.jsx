"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { RefreshCw, RotateCcw, ShoppingBag, Trash2, XCircle } from "lucide-react";
import { useState } from "react";
import { apiFetch, errorMessage, newIdempotencyKey, useApi } from "@/lib/api";
import { notifyCartChanged } from "@/lib/cart";
import { orderChannels } from "@/lib/order";
import { useOrderSettings } from "@/lib/use-order-settings";
import { formatPrice } from "@/lib/templates";
import { payOrder } from "./checkout";
import { MediaImage } from "./media-image";
import { WhatsAppOrder } from "./whatsapp-order";
import { ListSkeleton } from "./skeletons";

// Account cart (Cart-first PRD v1.2). Every purchase goes through a cart line and each line is paid on its own. The
// payment state of a line and the actions it allows come from the server (payment.state / payment.actions):
// unpaid -> Bayar; payment running -> Lanjutkan / Batalkan; outcome unknown -> Cek status; last payment failed,
// expired or cancelled -> the line is unpaid again with "Bayar ulang". Prices here are estimates.
const outcomeLabels = { FAILED: "Pembayaran gagal", EXPIRED: "Pembayaran kedaluwarsa", CANCELLED: "Pembayaran dibatalkan" };
const cancelPrompt = "Batalkan pembayaran ini? Instruksi pembayaran yang sudah dibuat (nomor VA, kode QR, atau kode bayar) ikut dibatalkan. Item tetap ada di keranjang.";

function PaymentBadge({ payment }) {
  if (payment.state === "AWAITING_PAYMENT") return <span className="status-badge status-badge--draft">Menunggu pembayaran</span>;
  if (payment.state === "PROCESSING") return <span className="status-badge status-badge--draft">Sedang diproses</span>;
  if (payment.lastOutcome) return <span className="status-badge status-badge--danger">{outcomeLabels[payment.lastOutcome] ?? "Belum dibayar"}</span>;
  return <span className="status-badge status-badge--muted">Belum dibayar</span>;
}

function paymentNote(payment) {
  if (payment.state === "AWAITING_PAYMENT") return "Selesaikan pembayaran yang sedang berjalan, atau batalkan untuk mengubah item ini.";
  if (payment.state === "PROCESSING") return "Kami sedang memastikan status pembayaran dengan Midtrans. Periksa lagi sebentar.";
  if (payment.lastOutcome) return "Item kembali belum dibayar. Pesanan sebelumnya tetap tercatat; bayar ulang membuat pesanan baru.";
  return null;
}

// Continue, cancel or check the payment of an order (shared by cart lines and older orders).
function PaymentActions({ actions, orderId, busy, onRun }) {
  return (
    <>
      {actions.includes("continue") && (
        <button type="button" className="button button--forest" disabled={busy} onClick={() => onRun("continue", orderId)}>Lanjutkan pembayaran</button>
      )}
      {actions.includes("refresh") && (
        <button type="button" className="button button--outline" disabled={busy} onClick={() => onRun("refresh", orderId)}>
          <RefreshCw size={16} aria-hidden="true" /> Cek status
        </button>
      )}
      {actions.includes("cancel") && (
        <button type="button" className="button button--outline" disabled={busy} onClick={() => onRun("cancel", orderId)}>
          <XCircle size={16} aria-hidden="true" /> Batalkan
        </button>
      )}
    </>
  );
}

// orderSettings: null while loading; the order buttons then wait, so the closed website checkout never flashes.
function CartLine({ item, busy, orderSettings, onChangeBundle, onRemove, onRun }) {
  const { payment } = item;
  const image = item.template.thumbnailUrl ?? item.template.previewImageUrl;
  const checkout = `/checkout?template=${encodeURIComponent(item.template.slug)}&paket=${encodeURIComponent(item.bundle.id)}&item=${encodeURIComponent(item.id)}`;
  const canEdit = payment.actions.includes("edit") && item.bundleOptions.length > 1;
  const note = paymentNote(payment);
  const channels = orderSettings ? orderChannels(orderSettings) : { website: false, whatsapp: false };
  const canOrder = payment.actions.includes("checkout");
  return (
    <li className="cart-line" data-unavailable={!item.available || undefined}>
      <div className="cart-line__media">
        {image ? <MediaImage src={image} alt="" fill sizes="96px" unoptimized /> : <ShoppingBag size={26} aria-hidden="true" />}
      </div>
      <div className="cart-line__body">
        {item.available
          ? <Link className="cart-line__name" href={`/template/${item.template.slug}`}>{item.template.name}</Link>
          : <span className="cart-line__name">{item.template.name}</span>}
        {canEdit ? (
          <label className="cart-line__bundle">
            <span>Paket</span>
            <select value={item.bundle.id} disabled={busy} onChange={(event) => onChangeBundle(item, event.target.value)}>
              {item.bundleOptions.map((option) => <option key={option.id} value={option.id}>{option.name} · {formatPrice(option.price)}</option>)}
            </select>
          </label>
        ) : <span className="cart-line__meta">Paket {item.bundle.name}</span>}
        <div className="cart-line__status">
          {item.available
            ? <strong className="cart-line__price">{formatPrice(payment.state === "UNPAID" ? item.estimatedPrice : payment.amount)}</strong>
            : <span className="status-badge status-badge--muted">Tidak tersedia</span>}
          <PaymentBadge payment={payment} />
        </div>
        {note && <p className="cart-line__note">{note}{payment.orderId && <> <Link href={`/pesanan/${payment.orderId}`}>Detail pesanan</Link></>}</p>}
      </div>
      <div className="cart-line__actions">
        {canOrder && channels.whatsapp && (
          <WhatsAppOrder compact settings={orderSettings} template={item.template}
            bundle={{ id: item.bundle.id, name: item.bundle.name, price: item.estimatedPrice }} />
        )}
        {canOrder && channels.website && (
          <Link className={`button ${channels.whatsapp ? "button--outline" : "button--forest"}`} href={checkout} aria-disabled={busy || undefined}>
            {payment.lastOutcome ? <><RotateCcw size={16} aria-hidden="true" /> Bayar ulang</> : "Bayar sekarang"}
          </Link>
        )}
        {!item.available && payment.state === "UNPAID" && <span className="field-hint">Template atau paket ini sudah tidak dijual.</span>}
        <PaymentActions actions={payment.actions} orderId={payment.orderId} busy={busy} onRun={(action, orderId) => onRun(item.id, action, orderId)} />
        {payment.actions.includes("delete") && (
          <button type="button" className="button button--outline" onClick={() => onRemove(item)} disabled={busy}>
            <Trash2 size={16} aria-hidden="true" /> Hapus
          </button>
        )}
      </div>
    </li>
  );
}

// Unpaid orders that are not tied to a cart line (made before checkout went through the cart).
function OtherOrders({ orders, busy, onRun }) {
  return (
    <section className="cart-orders" aria-labelledby="cart-orders-title">
      <h2 id="cart-orders-title">Pembayaran belum selesai</h2>
      <p className="field-hint">Pesanan ini dibuat sebelum checkout lewat keranjang. Lanjutkan atau batalkan yang masih berjalan; yang gagal bisa dikembalikan ke keranjang.</p>
      <ul className="cart-list">
        {orders.map((order) => (
          <li key={order.id} className="cart-line cart-line--order">
            <div className="cart-line__body">
              <Link className="cart-line__name" href={`/pesanan/${order.id}`}>{order.templateName}{order.type === "EXTENSION" && " · perpanjangan"}</Link>
              <span className="cart-line__meta">Paket {order.bundleName} · <span className="cart-line__ref">{order.reference}</span></span>
              <div className="cart-line__status">
                <strong className="cart-line__price">{formatPrice(order.amount)}</strong>
                <PaymentBadge payment={order} />
              </div>
            </div>
            <div className="cart-line__actions">
              <PaymentActions actions={order.actions} orderId={order.id} busy={busy === order.id} onRun={(action, orderId) => onRun(order.id, action, orderId)} />
              {order.actions.includes("restore") && (
                <button type="button" className="button button--forest" disabled={busy === order.id} onClick={() => onRun(order.id, "restore", order.id)}>
                  <ShoppingBag size={16} aria-hidden="true" /> Kembalikan ke keranjang
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The cart is a view of the dashboard (/dashboard?view=cart), next to the invitations; the dashboard handles sign-in.
export function CartView() {
  const router = useRouter();
  const { data, error, loading, reload } = useApi("cart");
  const orderSettings = useOrderSettings();
  const [busy, setBusy] = useState(null);
  const [failure, setFailure] = useState(null);

  async function run(rowId, work) {
    setBusy(rowId);
    setFailure(null);
    try {
      await work();
      notifyCartChanged();
    } catch (caught) {
      setFailure(caught);
    } finally {
      setBusy(null);
      reload();
    }
  }
  const changeBundle = (item, bundleId) => run(item.id, () =>
    apiFetch(`cart/items/${item.id}`, { method: "PATCH", body: { bundleId, revision: item.revision } }));
  const remove = (item) => run(item.id, () => apiFetch(`cart/items/${item.id}`, { method: "DELETE" }));
  const payment = (rowId, action, orderId) => {
    if (action === "cancel" && !window.confirm(cancelPrompt)) return;
    run(rowId, async () => {
      if (action === "continue") {
        // Resumes the same Snap session (never a new order); the order page then shows the confirmed status.
        const result = await payOrder(orderId, newIdempotencyKey("pay"));
        if (!result.redirected) router.push(`/pesanan/${orderId}`);
      } else if (action === "cancel") {
        await apiFetch(`orders/${orderId}/cancel`, { method: "POST" });
      } else if (action === "refresh") {
        await apiFetch(`orders/${orderId}/payment/refresh`, { method: "POST" });
      } else if (action === "restore") {
        await apiFetch("cart/restore", { method: "POST", body: { orderId } });
      }
    });
  };

  const items = data?.items ?? [];
  const orders = data?.orders ?? [];
  const activeOrder = failure?.fields?.orderId;
  return (
    <section className="cart-page" aria-label="Keranjang">
      {error && <p className="field-error" role="alert">{errorMessage(error)} <button type="button" className="text-link" onClick={reload}>Coba lagi</button></p>}
      {!data && !error && <ListSkeleton label="Memuat keranjang…" rows={2} />}
      {failure && (
        <p className="field-error" role="alert">
          {errorMessage(failure)}{activeOrder && <> <Link href={`/pesanan/${activeOrder}`}>Lihat pembayaran</Link></>}
        </p>
      )}
      {data && items.length === 0 && (
        <div className="cart-empty">
          <ShoppingBag size={34} aria-hidden="true" />
          <p>Keranjang masih kosong. Simpan template yang Anda minati, lalu beli kapan saja.</p>
          <Link className="button button--forest" href="/template">Pilih template</Link>
        </div>
      )}
      {items.length > 0 && (
        <div className="cart-layout">
          <ul className="cart-list" aria-busy={loading || undefined}>
            {items.map((item) => (
              <CartLine key={item.id} item={item} busy={busy === item.id} orderSettings={orderSettings} onChangeBundle={changeBundle} onRemove={remove} onRun={payment} />
            ))}
          </ul>
          <aside className="editor-panel cart-summary" aria-label="Ringkasan keranjang">
            <dl className="summary-list">
              <div><dt>Item</dt><dd>{data.count}</dd></div>
              <div className="summary-list__total"><dt>Perkiraan total</dt><dd>{formatPrice(data.estimatedTotal)}</dd></div>
            </dl>
            <p className="field-hint">Setiap template dibayar dalam satu transaksi. Harga, paket, dan voucher dicek ulang saat checkout. Item dihapus dari keranjang setelah pembayarannya terverifikasi; pembayaran yang gagal mengembalikannya ke status belum dibayar.</p>
          </aside>
        </div>
      )}
      {orders.length > 0 && <OtherOrders orders={orders} busy={busy} onRun={payment} />}
    </section>
  );
}
