"use client";

import { MessageCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { whatsappDigits } from "@/lib/order";
import { absoluteUrl } from "@/lib/seo";
import { useOrderSettings } from "@/lib/use-order-settings";

// "Hubungi admin" over WhatsApp: the number set in the admin app (order settings), else the company number. The
// prefilled message only says where the visitor is; it carries no personal data.
function contactUrl(settings, path) {
  const template = /^\/template\/([^/]+)/.exec(path ?? "")?.[1];
  const message = [
    "Halo Admin Temuaku! Saya ingin bertanya tentang undangan digital.",
    template && `Template: ${absoluteUrl(`/template/${template}`)}`,
  ].filter(Boolean).join("\n");
  return `https://wa.me/${whatsappDigits(settings)}?text=${encodeURIComponent(message)}`;
}

// Full-screen template screens (demo preview, Coba Edit) show ContactAdminButton in their toolbar instead; the
// owner's preview and the invitation editor keep their own controls.
const hidden = [/^\/template\/[^/]+\/(coba|preview)(\/|$)/, /^\/undangan\/[^/]+\/(preview|perpanjang)(\/|$)/, /^\/editor\//];

function CurrentFloating() {
  const path = usePathname() ?? "/";
  const settings = useOrderSettings();
  if (hidden.some((pattern) => pattern.test(path))) return null;
  return (
    <a className="whatsapp-float" href={contactUrl(settings, path)} target="_blank" rel="noopener noreferrer"
      aria-label="Hubungi admin lewat WhatsApp">
      <MessageCircle size={26} aria-hidden="true" />
      <span className="whatsapp-float__label">Chat Admin</span>
    </a>
  );
}

// Floating WhatsApp button on every page (root layout). The path is request data: read inside Suspense so pages
// stay prerenderable.
export function FloatingWhatsApp() {
  return <Suspense fallback={null}><CurrentFloating /></Suspense>;
}

// "Hubungi Admin" at the top right of the full-screen template screens.
export function ContactAdminButton({ slug }) {
  const settings = useOrderSettings();
  return (
    <a className="contact-admin" href={contactUrl(settings, `/template/${slug}`)} target="_blank" rel="noopener noreferrer"
      aria-label="Hubungi admin lewat WhatsApp">
      <MessageCircle size={17} aria-hidden="true" /><span>Hubungi Admin</span>
    </a>
  );
}
