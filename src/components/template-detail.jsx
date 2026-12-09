"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, Camera, Check, LayoutTemplate, ShoppingBag } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { orderChannels } from "@/lib/order";
import { addToCart } from "@/lib/cart";
import { formatBytes, formatPrice } from "@/lib/templates";
import { useSession } from "@/lib/supabase";
import { AuthDialog } from "./account";
import { FavoriteButton } from "./favorite-button";
import { InvitationCard } from "./invitation-card";
import { MediaImage } from "./media-image";
import { WhatsAppOrder } from "./whatsapp-order";

export function TemplateDetailGallery({ template, images = [] }) {
  const photo = images.find((image) => image.url);
  const panels = [
    { id: "cover", label: "Sampul", icon: LayoutTemplate },
    { id: "event", label: "Acara", icon: CalendarDays },
    ...(photo ? [{ id: "photo", label: "Foto", icon: Camera }] : []),
  ];
  const [active, setActive] = useState("cover");
  return (
    <div className="detail-gallery">
      <div className="detail-gallery__controls" role="group" aria-label="Bagian desain undangan">
        {panels.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => setActive(id)} aria-pressed={active === id} aria-label={label}>
            <Icon size={19} aria-hidden="true" /><span>{label}</span>
          </button>
        ))}
      </div>
      <div className="detail-gallery__stage">
        {active === "cover" && <InvitationCard template={template} priority="high" sizes="(max-width: 767px) 70vw, 420px" />}
        {active === "event" && (
          <div className={`invitation-art invitation-art--event motif-${template.motif}`}>
            <div className="invitation-art__frame" />
            <div className="invitation-art__copy"><CalendarDays size={24} /><strong>Hari Bahagia</strong><span>Tanggal & lokasi acara kalian</span></div>
          </div>
        )}
        {active === "photo" && photo && (
          <div className="invitation-art detail-gallery__photo">
            <MediaImage src={photo.url} alt={`Contoh desain ${template.name}`} />
          </div>
        )}
        <div className="detail-gallery__favorite"><FavoriteButton template={template} /></div>
      </div>
    </div>
  );
}

function bundleFacts(bundle) {
  return [
    `Aktif ${bundle.durationDays} hari sejak terbit`,
    `Terbitkan dalam ${bundle.activationWindowDays} hari setelah bayar`,
    `Hingga ${bundle.maxPhotos} foto`,
    `Musik hingga ${formatBytes(bundle.maxMusicBytes)}`,
    ...(Array.isArray(bundle.features) ? bundle.features.filter((item) => typeof item === "string") : []),
    bundle.extensionEnabled ? "Bisa diperpanjang" : null,
  ].filter(Boolean);
}

// Bundle choice → checkout and/or WhatsApp, by the service mode set in the admin app (Assisted Order PRD v1.4). Prices
// come from the catalog; the checkout quote (or the admin, for WhatsApp orders) confirms them.
export function BundlePicker({ template, bundles, orderSettings }) {
  const [selected, setSelected] = useState(bundles[0]?.id ?? "");
  const [signIn, setSignIn] = useState(null);
  const [cart, setCart] = useState({ busy: false, result: null, error: null });
  const { status } = useSession();
  const bundle = bundles.find((item) => item.id === selected);
  const checkout = `/checkout?template=${encodeURIComponent(template.slug)}&paket=${encodeURIComponent(bundle?.id ?? "")}`;

  // "Tambahkan ke Keranjang": saved on the account (sign in first); the same template + bundle is kept once.
  async function addCart() {
    if (status === "signed-out") {
      setSignIn(`/template/${template.slug}#paket`);
      return;
    }
    if (cart.busy || !bundle) return;
    setCart({ busy: true, result: null, error: null });
    try {
      await addToCart(template.id, bundle.id);
      setCart({ busy: false, result: "added", error: null });
    } catch (error) {
      setCart({ busy: false, result: error?.code === "ALREADY_IN_CART" ? "exists" : null, error: error?.code === "ALREADY_IN_CART" ? null : error });
    }
  }
  // Not signed in: sign in or sign up in a dialog first, then continue to the checkout.
  const askSignIn = status === "signed-out";
  const channels = orderChannels(orderSettings);
  if (!bundles.length) {
    return <p className="notice" role="status">Paket untuk template ini belum tersedia, jadi template belum dapat dibeli.</p>;
  }
  return (
    <div id="paket" className="bundle-picker">
      <h2>Pilih Paket</h2>
      <div className="bundle-list" role="radiogroup" aria-label="Paket">
        {bundles.map((item) => (
          <label key={item.id} className="bundle-option" data-selected={item.id === selected}>
            <input type="radio" name="bundle" value={item.id} checked={item.id === selected}
              onChange={() => { setSelected(item.id); setCart({ busy: false, result: null, error: null }); }} />
            <span className="bundle-option__head"><strong>{item.name}</strong><span>{formatPrice(item.price)}</span></span>
            {item.description && <span className="bundle-option__copy">{item.description}</span>}
            <ul className="feature-list">
              {bundleFacts(item).map((fact) => <li key={fact}><Check size={15} aria-hidden="true" />{fact}</li>)}
            </ul>
          </label>
        ))}
      </div>
      {channels.whatsapp && bundle && (
        <WhatsAppOrder settings={orderSettings} template={template}
          bundle={{ id: bundle.id, name: bundle.name, price: bundle.price, durationDays: bundle.durationDays, maxPhotos: bundle.maxPhotos }} />
      )}
      <div className="bundle-picker__actions">
        {channels.website && (
          <Link className={`button ${channels.whatsapp ? "button--outline" : "button--forest"}`} href={checkout}
            onClick={(event) => { if (askSignIn) { event.preventDefault(); setSignIn(checkout); } }}>
            {channels.whatsapp ? "Beli di website" : `Beli ${bundle?.name ?? "paket"}`}
          </Link>
        )}
        <button type="button" className="button button--outline" onClick={addCart} disabled={cart.busy || status === "loading"}>
          <ShoppingBag size={16} aria-hidden="true" /> {cart.busy ? "Menambahkan…" : "Tambahkan ke Keranjang"}
        </button>
      </div>
      {cart.result && (
        <p className="field-hint" role="status">
          {cart.result === "added" ? `${template.name} (${bundle?.name}) ditambahkan ke keranjang.` : "Template dengan paket ini sudah ada di keranjang."}{" "}
          <Link href="/dashboard?view=cart">Lihat keranjang</Link>
        </p>
      )}
      {cart.error && <p className="field-error" role="alert">{errorMessage(cart.error)}</p>}
      <AuthDialog open={Boolean(signIn)} next={signIn ?? checkout} onClose={() => setSignIn(null)} />
    </div>
  );
}
