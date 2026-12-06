"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { CalendarDays, Camera, Check, LayoutTemplate } from "lucide-react";
import { formatBytes, formatPrice } from "@/lib/templates";
import { useSession } from "@/lib/supabase";
import { AuthDialog } from "./account";
import { FavoriteButton } from "./favorite-button";
import { InvitationCard } from "./invitation-card";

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
        {active === "cover" && <InvitationCard template={template} />}
        {active === "event" && (
          <div className={`invitation-art invitation-art--event motif-${template.motif}`}>
            <div className="invitation-art__frame" />
            <div className="invitation-art__copy"><CalendarDays size={24} /><strong>Hari Bahagia</strong><span>Tanggal & lokasi acara kalian</span></div>
          </div>
        )}
        {active === "photo" && photo && (
          <div className="invitation-art detail-gallery__photo">
            <Image src={photo.url} alt={`Contoh desain ${template.name}`} fill unoptimized />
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

// Bundle choice → checkout. Prices come from the catalog; the checkout quote recalculates them on the server.
export function BundlePicker({ template, bundles }) {
  const [selected, setSelected] = useState(bundles[0]?.id ?? "");
  const [signIn, setSignIn] = useState(false);
  const { status } = useSession();
  const bundle = bundles.find((item) => item.id === selected);
  const checkout = `/checkout?template=${encodeURIComponent(template.slug)}&paket=${encodeURIComponent(bundle?.id ?? "")}`;
  // Not signed in: sign in or sign up in a dialog first, then continue to the checkout.
  const askSignIn = status === "signed-out";
  if (!bundles.length) {
    return <p className="notice" role="status">Paket untuk template ini belum tersedia, jadi template belum dapat dibeli.</p>;
  }
  return (
    <div id="paket" className="bundle-picker">
      <h2>Pilih Paket</h2>
      <div className="bundle-list" role="radiogroup" aria-label="Paket">
        {bundles.map((item) => (
          <label key={item.id} className="bundle-option" data-selected={item.id === selected}>
            <input type="radio" name="bundle" value={item.id} checked={item.id === selected} onChange={() => setSelected(item.id)} />
            <span className="bundle-option__head"><strong>{item.name}</strong><span>{formatPrice(item.price)}</span></span>
            {item.description && <span className="bundle-option__copy">{item.description}</span>}
            <ul className="feature-list">
              {bundleFacts(item).map((fact) => <li key={fact}><Check size={15} aria-hidden="true" />{fact}</li>)}
            </ul>
          </label>
        ))}
      </div>
      <Link className="button button--forest" href={checkout}
        onClick={(event) => { if (askSignIn) { event.preventDefault(); setSignIn(true); } }}>
        Beli {bundle?.name ?? "paket"}
      </Link>
      <AuthDialog open={signIn} next={checkout} onClose={() => setSignIn(false)} />
    </div>
  );
}
