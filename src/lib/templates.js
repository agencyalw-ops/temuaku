// Display helpers for catalog templates. Template data always comes from the backend (lib/catalog.js); the motif only
// picks one of the approved CSS colorways for placeholders and is derived from the slug so it is stable.
const motifs = ["ivory", "green", "sunset", "pink", "ocean", "gold", "midnight"];
// Sample names shown on design cards, the same sample data the backend uses for demo previews.
export const sampleCouple = ["Aditya", "Anindya"];

export function motifFor(slug = "") {
  let hash = 0;
  for (const char of slug) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return motifs[hash % motifs.length];
}

export const sortOptions = [
  { value: "newest", label: "Terbaru" },
  { value: "name", label: "Nama A–Z" },
  { value: "price_asc", label: "Harga terendah" },
  { value: "price_desc", label: "Harga tertinggi" },
];

// Backend catalog item → card shape used by the approved components.
export function toTemplateCard(item) {
  return {
    id: item.id, slug: item.slug, name: item.name, description: item.description ?? "",
    category: item.category?.name ?? "", categorySlug: item.category?.slug ?? "", occasion: item.category?.name || "Wedding",
    price: item.startingPrice ?? null, thumbnailUrl: item.thumbnailUrl ?? null, previewImageUrl: item.previewImageUrl ?? null, previewImageSrcSet: item.previewImageSrcSet ?? null,
    couple: sampleCouple, date: null, motif: motifFor(item.slug),
  };
}

const priceFormatter = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

// Money arrives as a decimal string ("99000"); BigInt keeps it exact.
export function formatPrice(price) {
  if (price === null || price === undefined || price === "") return "Harga belum tersedia";
  try {
    return priceFormatter.format(BigInt(price));
  } catch {
    return priceFormatter.format(Number(price));
  }
}

export function formatDate(date) {
  if (!date) return "Tanggal menyusul";
  const value = new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00+07:00` : date);
  return Number.isNaN(value.getTime()) ? "Tanggal menyusul" : dateFormatter.format(value);
}

export function formatDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : dateTimeFormatter.format(date) + " WIB";
}

export function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value)) return "-";
  return value >= 1024 * 1024 ? `${Math.round(value / 104857.6) / 10} MB` : `${Math.ceil(value / 1024)} KB`;
}
