// Assisted Order PRD v1.4 §4: "Pesan via WhatsApp". The customer sends the prefilled message themselves; opening
// WhatsApp creates no order and no payment. The message is a request, not a price commitment: the admin confirms the
// offer when creating the order. It never carries personal data, photos or payment details.
import { useEffect, useState } from "react";
import { company } from "./company";
import { apiUrl } from "./config";
import { absoluteUrl } from "./seo";
import { formatPrice } from "./templates";

// Which buttons a page shows for a mode: the website checkout, WhatsApp, or both.
export function orderChannels(settings) {
  const mode = settings?.serviceMode ?? "ADMIN_ASSISTED";
  return { website: mode !== "ADMIN_ASSISTED", whatsapp: mode !== "SELF_SERVICE" };
}

// wa.me digits: the number set in the admin app, else the company number from the footer.
export function whatsappDigits(settings) {
  return settings?.whatsappDigits || company.phoneE164.replace(/^\+/, "");
}

// template: { id, name, slug }; bundle: { id, name, price?, durationDays?, maxPhotos? }.
export function orderMessage(template, bundle) {
  return [
    "Halo Admin Temuaku! Saya ingin memesan undangan digital.",
    `Template: ${template.name}`,
    template.id && `Template ID: ${template.id}`,
    `Paket: ${bundle.name}`,
    bundle.id && `Bundle ID: ${bundle.id}`,
    bundle.price != null && bundle.price !== "" && `Harga: ${formatPrice(bundle.price)}`,
    bundle.durationDays && `Durasi: ${bundle.durationDays} hari sejak publikasi pertama`,
    bundle.maxPhotos && `Jumlah foto: ${bundle.maxPhotos}`,
    `Link template: ${absoluteUrl(`/template/${template.slug}`)}`,
    "Mohon informasi pembayaran dan proses pembuatannya. Terima kasih!",
  ].filter(Boolean).join("\n");
}

export function whatsappOrderUrl(settings, message) {
  return `https://wa.me/${whatsappDigits(settings)}?text=${encodeURIComponent(message)}`;
}

// Client pages without server data (cart): one request per page load, same fallback as getOrderSettings.
const fallback = { serviceMode: "ADMIN_ASSISTED", whatsappNumber: null, whatsappDigits: null };
let pending = null;
function loadOrderSettings() {
  pending ??= fetch(apiUrl + "/api/catalog/order-settings", { headers: { Accept: "application/json" } })
    .then((response) => (response.ok ? response.json() : null))
    .then((body) => body?.data ?? null, () => null)
    .then((data) => {
      if (!data) pending = null;
      return data ?? fallback;
    });
  return pending;
}

// null while loading.
export function useOrderSettings() {
  const [settings, setSettings] = useState(null);
  useEffect(() => {
    let live = true;
    loadOrderSettings().then((value) => { if (live) setSettings(value); });
    return () => { live = false; };
  }, []);
  return settings;
}
