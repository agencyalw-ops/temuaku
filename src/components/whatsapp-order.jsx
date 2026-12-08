"use client";

import { Copy, MessageCircle } from "lucide-react";
import { useState } from "react";
import { orderMessage, whatsappOrderUrl } from "@/lib/order";

// "Pesan via WhatsApp" for one template + bundle (Assisted Order PRD v1.4 §4–5). No sign-in needed. Opening WhatsApp
// is not an order: the customer sends the message, then the admin confirms price, payment and the invitation content.
// "Salin pesan" is the fallback when WhatsApp does not open.
export function WhatsAppOrder({ settings, template, bundle, compact = false, label = "Pesan via WhatsApp" }) {
  const [copied, setCopied] = useState(null);
  const message = orderMessage(template, bundle);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div className={`whatsapp-order${compact ? " whatsapp-order--compact" : ""}`}>
      <div className="whatsapp-order__actions">
        <a className="button button--forest whatsapp-order__open" href={whatsappOrderUrl(settings, message)} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={17} aria-hidden="true" /> {label}
        </a>
        <button type="button" className="button button--outline" onClick={copy}>
          <Copy size={16} aria-hidden="true" /> Salin pesan
        </button>
      </div>
      {!compact && <p className="field-hint">Pemesanan dan pembuatan undangan dibantu admin. Admin akan mengonfirmasi harga, cara pembayaran, dan data undanganmu lewat WhatsApp.</p>}
      {copied === "done" && <p className="field-hint" role="status">Pesan disalin. Tempel di WhatsApp ke nomor admin.</p>}
      {copied === "failed" && (
        <label className="whatsapp-order__fallback">
          <span>Salin pesan ini secara manual:</span>
          <textarea readOnly rows={6} value={message} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}
