"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { History, House, LayoutGrid, Mail, UserRound } from "lucide-react";
import { useCartCount } from "@/lib/cart";
import { useSession } from "@/lib/supabase";
import { guestLinkClick } from "./account";

// Mobile Page System PRD §2: app-like bottom navigation on phones (CSS shows it below 768px only). It supplements
// the header menu and the dashboard tabs; it reuses the existing pages. Protected destinations open the login popup
// for guests and continue there after signing in.
const items = [
  { id: "home", label: "Beranda", href: "/", icon: House },
  { id: "templates", label: "Template", href: "/template", icon: LayoutGrid },
  { id: "invitations", label: "Undangan", href: "/dashboard?view=invitations", icon: Mail, private: true },
  { id: "history", label: "Riwayat", href: "/dashboard?view=orders", icon: History, private: true },
  { id: "profile", label: "Profil", href: "/dashboard?view=profile", icon: UserRound, private: true },
];

// Screens with their own navigation: guest-facing previews, full-screen editors, sign-in and payment.
const hidden = [
  /^\/(masuk|daftar|lupa-sandi|atur-sandi|checkout)(\/|$)/, /^\/auth\//, /^\/editor\//,
  /^\/template\/[^/]+\/(coba|preview)(\/|$)/, /^\/undangan\/[^/]+\/(preview|perpanjang)(\/|$)/,
];

function activeItem(path, view) {
  if (path === "/") return "home";
  if (path.startsWith("/template")) return "templates";
  if (path.startsWith("/pesanan/") || path.startsWith("/refund/")) return "history";
  if (path.startsWith("/undangan/")) return "invitations";
  if (path === "/dashboard") {
    if (view === "orders") return "history";
    if (view === "profile") return "profile";
    return "invitations";
  }
  return null;
}

function Bar({ path, view }) {
  const { status } = useSession();
  const active = activeItem(path, view);
  // Unpaid cart lines live under Undangan (the cart is a view of it), so the alert badge sits on that item.
  const cartCount = useCartCount(path);
  return (
    <nav className="mobile-bottom-nav" aria-label="Navigasi utama">
      {items.map(({ id, label, href, icon: Icon, private: needsAccount }) => (
        <Link key={id} href={href} onClick={needsAccount ? (event) => guestLinkClick(event, status, href) : undefined}
          aria-current={active === id ? "page" : undefined}
          aria-label={id === "invitations" && cartCount > 0 ? `${label}, ${cartCount} item di keranjang` : undefined}>
          <Icon size={21} strokeWidth={active === id ? 2.3 : 1.8} aria-hidden="true" />
          <span>{label}</span>
          {id === "invitations" && cartCount > 0 && (
            <span className="mobile-bottom-nav__badge" aria-hidden="true">{cartCount > 99 ? "99+" : cartCount}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}

// Path and query are request data: read inside Suspense so pages stay prerenderable (the bar streams in).
function CurrentBar() {
  const path = usePathname() ?? "/";
  const view = useSearchParams().get("view");
  if (hidden.some((pattern) => pattern.test(path))) return null;
  return <Bar path={path} view={view} />;
}

export function MobileBottomNav() {
  return <Suspense fallback={null}><CurrentBar /></Suspense>;
}
