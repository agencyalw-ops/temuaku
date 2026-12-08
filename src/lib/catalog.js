// Server-side catalog reads (User Backend PRD §05/§17). Results are cached for a few minutes per server instance.
// Failures throw, so an outage is never cached and never replaced by mock data: callers show an "unavailable" state.
import { cacheLife } from "next/cache";
import { apiUrl } from "./config";

export class CatalogUnavailable extends Error {}

async function read(path) {
  if (!apiUrl) throw new CatalogUnavailable("NEXT_PUBLIC_API_URL belum diatur.");
  let response;
  try {
    response = await fetch(apiUrl + "/api/catalog/" + path, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  } catch {
    throw new CatalogUnavailable("Katalog tidak dapat dihubungi.");
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new CatalogUnavailable("Katalog sedang tidak tersedia.");
  return response.json();
}

// List endpoints always exist on a backend that serves the catalog: a 404 means NEXT_PUBLIC_API_URL points at a
// deployment without /api/catalog, which is an outage, not an empty result.
async function readList(path) {
  const body = await read(path);
  if (!body) throw new CatalogUnavailable("Endpoint katalog tidak ditemukan di " + apiUrl + ".");
  return body;
}

export async function getCollection() {
  "use cache";
  cacheLife("minutes");
  return (await readList("collection")).data;
}

// Mobile "Template Unggulan": 0–3 templates chosen in the admin app, already filtered to purchasable ones.
// null when the backend has no such endpoint (older deployment): the section is then simply not shown.
export async function getMobileFeatured() {
  "use cache";
  cacheLife("minutes");
  return (await read("mobile-featured"))?.data ?? null;
}

export async function getCategories() {
  "use cache";
  cacheLife("minutes");
  return (await readList("categories")).data;
}

// params: { page, limit, search, category, sort } (already validated by the caller).
export async function getTemplates(params) {
  "use cache";
  cacheLife("minutes");
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== undefined && value !== ""));
  return readList("templates?" + query);
}

export async function getTemplate(slug) {
  "use cache";
  cacheLife("minutes");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return null;
  return (await read("templates/" + slug))?.data ?? null;
}

export function demoPreviewUrl(slug) {
  return apiUrl + "/api/catalog/templates/" + encodeURIComponent(slug) + "/preview";
}

// Assisted Order PRD v1.4: how the site takes orders. The backend enforces the mode; this only decides which buttons
// to show. An unreachable or older backend reads as ADMIN_ASSISTED (the WhatsApp route still works), and that
// fallback is not cached.
async function readOrderSettings() {
  "use cache";
  cacheLife("minutes");
  const body = await read("order-settings");
  if (!body?.data) throw new CatalogUnavailable("Pengaturan pemesanan tidak tersedia.");
  return body.data;
}

export async function getOrderSettings() {
  try {
    return await readOrderSettings();
  } catch {
    return { serviceMode: "ADMIN_ASSISTED", whatsappNumber: null, whatsappDigits: null };
  }
}
