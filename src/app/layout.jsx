import localFont from "next/font/local";
import "./globals.css";
import "./mobile.css";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { FloatingWhatsApp } from "@/components/whatsapp-contact";
import { defaultImage, indexable, siteDescription, siteTitle, siteUrl } from "@/lib/seo";
import { LoginDialogHost } from "@/components/account";

const anton = localFont({
  src: "../../node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2",
  variable: "--font-display",
  display: "swap",
});
const playfair = localFont({
  src: [
    { path: "../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2", weight: "400 900", style: "normal" },
    { path: "../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-italic.woff2", weight: "400 900", style: "italic" },
  ],
  variable: "--font-editorial",
  display: "swap",
});
const jakarta = localFont({
  src: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--font-body",
  display: "swap",
});

// Site-wide defaults (SEO PRD P0). Public pages set their own canonical, description and sharing card through
// pageMetadata; account, payment and editor pages stay noindex. Non-production deployments are noindex everywhere.
export const metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteTitle, template: "%s | Temuaku" },
  description: siteDescription,
  applicationName: "Temuaku",
  // Google Search Console ownership (public token; the domain property is verified by the DNS TXT record instead).
  verification: { google: "J6dlDWBz90nMRApG01Dsqh1VXBK7o7ahn40CmG4C3YA" },
  openGraph: { type: "website", locale: "id_ID", siteName: "Temuaku", title: siteTitle, description: siteDescription, images: [defaultImage] },
  twitter: { card: "summary_large_image", title: siteTitle, description: siteDescription, images: [defaultImage.url] },
  ...(!indexable && { robots: { index: false, follow: false } }),
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" data-scroll-behavior="smooth" className={`${anton.variable} ${playfair.variable} ${jakarta.variable} antialiased`}>
      <body>{children}<FloatingWhatsApp /><MobileBottomNav /><LoginDialogHost /></body>
    </html>
  );
}
