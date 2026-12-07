"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleHelp, Heart, House, LayoutTemplate, Menu, ShoppingBag, UserRound, X } from "lucide-react";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import { useCartCount } from "@/lib/cart";
import { useSession } from "@/lib/supabase";
import { guestLinkClick } from "./account";

export function Wordmark({ light = false, link = true }) {
  const name = (
    <span className={`wordmark${light ? " wordmark--light" : ""}`}>
      temuaku<span>.{link && <span className="wordmark__domain">com</span>}</span>
    </span>
  );
  return link ? <Link className="wordmark-link" href="/" aria-label="Temuaku, beranda">{name}</Link> : name;
}

function NavLinks({ path }) {
  const { status } = useSession();
  const links = [
    { href: "/template", label: "Template" },
    { href: "/tentang", label: "About" },
    { href: "/dashboard", label: status === "signed-in" ? "Dashboard" : "Masuk" },
  ];
  return links.map(({ href, label }) => (
    <Link
      key={href} href={href}
      aria-current={path === href || path.startsWith(`${href}/`) ? "page" : undefined}
      className={href === "/dashboard" ? "nav-login" : undefined}
      onClick={href === "/dashboard" ? (event) => guestLinkClick(event, status, href) : undefined}
    >
      {label}
    </Link>
  ));
}

const mobileLinks = [
  { href: "/", label: "Beranda", icon: House },
  { href: "/template", label: "Template", icon: LayoutTemplate },
  { href: "/template?favorit=1", label: "Favorit", icon: Heart },
  { href: "/dashboard", label: "Undangan Saya", icon: UserRound, private: true },
  { href: "/dashboard?view=cart", label: "Keranjang", icon: ShoppingBag, private: true },
  { href: "/tentang#cara-kerja", label: "Cara Kerja", icon: CircleHelp },
];

export function MobileNavigation({ path, icon: Icon = Menu }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef(null);
  const dialogId = useId();
  const { status } = useSession();

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 767px)");
    function closeAtDesktopWidth(event) {
      if (!event.matches && dialog.current?.open) dialog.current.close();
    }
    mobile.addEventListener("change", closeAtDesktopWidth);
    return () => mobile.removeEventListener("change", closeAtDesktopWidth);
  }, []);

  function openMenu() {
    dialog.current.showModal();
    setOpen(true);
  }

  return (
    <div className="mobile-nav">
      <button
        type="button" className="icon-button mobile-nav__trigger"
        aria-label="Buka menu" aria-expanded={open} aria-haspopup="dialog"
        aria-controls={dialogId} onClick={openMenu}
      >
        <Icon size={23} aria-hidden="true" />
      </button>
      <dialog id={dialogId} ref={dialog} className="mobile-menu" aria-label="Menu seluler" onClose={() => setOpen(false)}>
        <div className="shell mobile-menu__header">
          <span aria-hidden="true" className="wordmark">temuaku<span>.com</span></span>
          <button type="button" className="icon-button" aria-label="Tutup menu" onClick={() => dialog.current.close()}>
            <X size={23} aria-hidden="true" />
          </button>
        </div>
        <nav className="shell mobile-menu__links" aria-label="Menu seluler">
          {mobileLinks.map(({ href, label, icon: ItemIcon, private: needsAccount }) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
              onClick={(event) => {
                dialog.current.close();
                if (needsAccount) guestLinkClick(event, status, href);
              }}>
              <ItemIcon size={21} aria-hidden="true" />{label}
            </Link>
          ))}
        </nav>
        <div className="shell">
          <div className="mobile-menu__collection">
            <p><strong>Koleksi Undangan</strong><span>Temukan desain untuk hari bahagia kalian.</span></p>
            <Link href="/template" className="button button--forest" onClick={() => dialog.current.close()}>Lihat Template</Link>
          </div>
        </div>
      </dialog>
    </div>
  );
}

// Cart icon with the number of lines (account cart; guests see the icon and sign in in the login popup). The cart is a
// view of the dashboard, next to the invitations. Phones hide the count here: the red alert sits on the Undangan item
// of the bottom bar and on the Keranjang filter.
const cartHref = "/dashboard?view=cart";

export function CartLink({ path }) {
  const count = useCartCount(path);
  const { status } = useSession();
  return (
    <Link href={cartHref} className="icon-button cart-link" onClick={(event) => guestLinkClick(event, status, cartHref)} aria-label={count ? `Keranjang, ${count} item` : "Keranjang"}>
      <ShoppingBag size={20} aria-hidden="true" />
      {count > 0 && <span className="cart-link__count" aria-hidden="true">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}

// On routes with runtime params the pathname is only known at request time, so the header streams in with a
// path-less fallback that looks the same.
export function Navbar() {
  return <Suspense fallback={<NavbarView path="" />}><CurrentNavbar /></Suspense>;
}

function CurrentNavbar() {
  return <NavbarView path={usePathname()} />;
}

function NavbarView({ path }) {
  return (
    <header className="site-header">
      <div className="shell nav-inner">
        <Wordmark />
        <div className="nav-end">
          <nav aria-label="Navigasi utama" className="desktop-nav"><NavLinks path={path} /></nav>
          <CartLink path={path} />
          <MobileNavigation key={path} path={path} />
        </div>
      </div>
    </header>
  );
}
