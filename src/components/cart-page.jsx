"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ShoppingBag, Trash2 } from "lucide-react";
import { useState } from "react";
import { apiFetch, errorMessage, useApi } from "@/lib/api";
import { notifyCartChanged } from "@/lib/cart";
import { formatPrice } from "@/lib/templates";
import { useSession } from "@/lib/supabase";
import { SignInRequired } from "./account";

// Account cart (Payment Recovery & Cart PRD v1.1 §6). Each line is bought on its own (one template per payment):
// "Checkout" opens the existing checkout with the line's template and bundle; prices here are estimates.
function CartLine({ item, busy, onChangeBundle, onRemove }) {
  const image = item.template.thumbnailUrl ?? item.template.previewImageUrl;
  const checkout = `/checkout?template=${encodeURIComponent(item.template.slug)}&paket=${encodeURIComponent(item.bundle.id)}&item=${encodeURIComponent(item.id)}`;
  return (
    <li className="cart-line" data-unavailable={!item.available || undefined}>
      <div className="cart-line__media">
        {image ? <Image src={image} alt="" fill sizes="96px" unoptimized /> : <ShoppingBag size={26} aria-hidden="true" />}
      </div>
      <div className="cart-line__body">
        {item.available
          ? <Link className="cart-line__name" href={`/template/${item.template.slug}`}>{item.template.name}</Link>
          : <span className="cart-line__name">{item.template.name}</span>}
        {item.available && item.bundleOptions.length > 1 ? (
          <label className="cart-line__bundle">
            <span>Paket</span>
            <select value={item.bundle.id} disabled={busy} onChange={(event) => onChangeBundle(item, event.target.value)}>
              {item.bundleOptions.map((option) => <option key={option.id} value={option.id}>{option.name} · {formatPrice(option.price)}</option>)}
            </select>
          </label>
        ) : <span className="cart-line__meta">Paket {item.bundle.name}</span>}
        {item.available
          ? <strong className="cart-line__price">{formatPrice(item.estimatedPrice)}</strong>
          : <span className="status-badge status-badge--muted">Tidak tersedia</span>}
      </div>
      <div className="cart-line__actions">
        {item.available
          ? <Link className="button button--forest" href={checkout} aria-disabled={busy || undefined}>Checkout</Link>
          : <span className="field-hint">Template atau paket ini sudah tidak dijual.</span>}
        <button type="button" className="button button--outline" onClick={() => onRemove(item)} disabled={busy}>
          <Trash2 size={16} aria-hidden="true" /> Hapus
        </button>
      </div>
    </li>
  );
}

export function CartPage() {
  const { status } = useSession();
  const { data, error, loading, reload } = useApi("cart");
  const [busy, setBusy] = useState(null);
  const [failure, setFailure] = useState(null);

  async function run(itemId, work) {
    setBusy(itemId);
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

  if (status !== "signed-in" && status !== "loading") return <SignInRequired />;
  const items = data?.items ?? [];
  return (
    <main className="shell cart-page">
      <Link className="back-link" href="/template"><ArrowLeft size={21} aria-hidden="true" /><span>Lihat template</span></Link>
      <h1 className="serif-heading">Keranjang</h1>
      {error && <p className="field-error" role="alert">{errorMessage(error)} <button type="button" className="text-link" onClick={reload}>Coba lagi</button></p>}
      {!data && !error && <p role="status">Memuat keranjang…</p>}
      {failure && <p className="field-error" role="alert">{errorMessage(failure)}</p>}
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
              <CartLine key={item.id} item={item} busy={busy === item.id} onChangeBundle={changeBundle} onRemove={remove} />
            ))}
          </ul>
          <aside className="editor-panel cart-summary" aria-label="Ringkasan keranjang">
            <dl className="summary-list">
              <div><dt>Item</dt><dd>{data.count}</dd></div>
              <div className="summary-list__total"><dt>Perkiraan total</dt><dd>{formatPrice(data.estimatedTotal)}</dd></div>
            </dl>
            <p className="field-hint">Setiap template dibayar dalam satu transaksi. Harga, paket, dan voucher dicek ulang saat checkout. Item dihapus dari keranjang setelah pembayarannya terverifikasi.</p>
          </aside>
        </div>
      )}
    </main>
  );
}
