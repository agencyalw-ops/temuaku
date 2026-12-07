// Search and sharing metadata shared by the public pages (SEO & AI Discovery PRD v1.0, P0). The canonical host is
// https://www.temuaku.com (the apex domain redirects there); NEXT_PUBLIC_SITE_URL can override it.
import { company } from "./company";
import { formatPrice } from "./templates";

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || company.url).replace(/\/+$/, "");

// Only the production deployment may be indexed: preview deployments and local builds say noindex everywhere.
export const indexable = process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : process.env.NODE_ENV === "production";

export const siteTitle = "Undangan Pernikahan Digital & Template Wedding | Temuaku";
export const siteDescription = "Pilih desain undangan pernikahan digital, personalisasi nama, foto, tanggal dan lokasi, lalu bagikan link undangan bersama Temuaku.";
export const defaultImage = { url: "/images/og-default.jpg", width: 1200, height: 630, alt: "Ilustrasi undangan pernikahan digital Temuaku" };

export const absoluteUrl = (path = "/") => new URL(path, siteUrl + "/").toString();

// Metadata of one public page. openGraph and twitter replace the parent's values as a whole (no deep merge), so every
// page sets all of their fields here. title is the page part ("%s | Temuaku" adds the brand) unless absoluteTitle.
export function pageMetadata({ title, absoluteTitle, description, path, image = defaultImage, index = true }) {
  const fullTitle = absoluteTitle ?? `${title} | ${company.name}`;
  return {
    title: absoluteTitle ? { absolute: absoluteTitle } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website", locale: "id_ID", siteName: company.name, url: path,
      title: fullTitle, description, images: [image],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [image.url] },
    ...(!index && { robots: { index: false, follow: true } }),
  };
}

// Serialized for a <script type="application/ld+json">: "<" is escaped so catalog text cannot close the script.
export function jsonLd(data) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

const componentNames = {
  opening: "sampul pembuka", countdown: "hitung mundur", gallery: "galeri foto",
  music_player: "musik latar", google_maps: "peta lokasi", animations: "animasi",
};

// A catalog description is used when it says more than the name; otherwise the text is built from the template's
// visible facts (style, features, starting price, active period), so search snippets stay accurate.
export function templateDescription(detail) {
  const own = (detail.description ?? "").trim();
  if (own.length >= 50 && own.toLowerCase() !== detail.name.toLowerCase()) return own.slice(0, 300);
  const style = detail.category?.name ? ` gaya ${detail.category.name}` : "";
  const features = (detail.components ?? []).map((name) => componentNames[name]).filter(Boolean);
  const cheapest = (detail.bundles ?? []).reduce((low, bundle) => (low && BigInt(low.price) <= BigInt(bundle.price) ? low : bundle), null);
  const parts = [`Template undangan pernikahan digital ${detail.name}${style}.`];
  if (features.length) parts.push(`Dilengkapi ${features.join(", ")}.`);
  if (cheapest) parts.push(`Mulai ${formatPrice(cheapest.price)}, aktif ${cheapest.durationDays} hari sejak pertama terbit.`);
  return parts.join(" ");
}

export const breadcrumbs = (items) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(({ name, path }, index) => ({ "@type": "ListItem", position: index + 1, name, item: absoluteUrl(path) })),
});
