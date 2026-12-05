"use client";

// "Coba edit" before purchase. Everything happens in the browser and nothing the visitor types or picks is sent to the
// server: text values stay in localStorage, photos in IndexedDB (a small copy for the preview and the original file for
// the real editor after purchase). The backend only supplies the template once, with markers in place of every value
// (GET /api/catalog/templates/[slug]/try-on); buildTryOnDocument fills them in here, escaped.
import { apiUrl } from "./config";

const valuesKey = (slug) => `temuaku:coba:v1:${slug}`;
const databaseName = "temuaku-coba";
const storeName = "photos";

export const tryOnLimits = { photos: 6, previewSide: 900, previewBytes: 250 * 1024, originalBytes: 15 * 1024 * 1024 };

export function readTryOnValues(slug) {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(valuesKey(slug)) ?? "null");
    return parsed && typeof parsed.values === "object" && !Array.isArray(parsed.values) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveTryOnValues(slug, values) {
  try {
    if (Object.keys(values).length) window.localStorage.setItem(valuesKey(slug), JSON.stringify({ values, updatedAt: new Date().toISOString() }));
    else window.localStorage.removeItem(valuesKey(slug));
  } catch {
    // Private mode or storage full: the preview still works for this visit.
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) { reject(new Error("IndexedDB tidak tersedia.")); return; }
    const request = window.indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, work) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const result = work(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(result?.result ?? result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

// Photos of one template: [{ id, slug, field, order, preview: Blob, original: Blob, name }] in field/order order.
export async function readTryOnPhotos(slug) {
  const all = await withStore("readonly", (store) => store.getAll());
  return all.filter((item) => item.slug === slug).sort((a, b) => a.field.localeCompare(b.field) || a.order - b.order);
}

export function putTryOnPhoto(photo) {
  return withStore("readwrite", (store) => store.put(photo));
}

export function deleteTryOnPhoto(id) {
  return withStore("readwrite", (store) => store.delete(id));
}

export async function clearTryOn(slug) {
  saveTryOnValues(slug, {});
  const photos = await readTryOnPhotos(slug).catch(() => []);
  await Promise.all(photos.map((photo) => deleteTryOnPhoto(photo.id)));
}

function encode(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

// Small copy for the preview: longest side ≤ 900 px, WebP (JPEG where the browser cannot encode WebP).
export async function previewCopy(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    for (const [side, quality] of [[tryOnLimits.previewSide, 0.8], [720, 0.7], [560, 0.65]]) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let blob = await encode(canvas, "image/webp", quality);
      if (!blob || blob.type !== "image/webp") blob = await encode(canvas, "image/jpeg", quality);
      if (blob && blob.size <= tryOnLimits.previewBytes) return blob;
    }
  } finally {
    bitmap.close?.();
  }
  throw new Error("Foto tidak dapat diperkecil untuk pratinjau.");
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export class TryOnError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// The template with markers and its sample values: { html, defaults }. Carries no visitor data.
export async function loadTryOnShell(slug, signal) {
  if (!apiUrl) throw new TryOnError(0, "NOT_CONFIGURED", "Layanan belum dikonfigurasi.");
  let response;
  try {
    response = await fetch(`${apiUrl}/api/catalog/templates/${encodeURIComponent(slug)}/try-on`, { headers: { Accept: "application/json" }, signal });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new TryOnError(0, "NETWORK", "Template tidak dapat dimuat. Periksa koneksi lalu coba lagi.");
  }
  const json = await response.json().catch(() => null);
  if (!response.ok || typeof json?.data?.html !== "string") {
    throw new TryOnError(response.status, json?.error?.code ?? "UNAVAILABLE",
      response.status === 429 ? "Terlalu sering memuat. Tunggu sebentar lalu muat ulang." : json?.error?.message ?? "Coba edit sedang tidak tersedia.");
  }
  return json.data;
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const dateFormat = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" });
const dateTimeFormat = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" });

function locationLabel(value) {
  if (typeof value === "string") return value.trim();
  const venue = value?.venue?.trim();
  if (!venue) return "";
  return value.address?.trim() ? `${venue}, ${value.address.trim()}` : venue;
}

function mapsLink(label) {
  const url = new URL("https://www.google.com/maps/search/");
  url.searchParams.set("api", "1");
  url.searchParams.set("query", label);
  return url.href;
}

// Text shown for a field value, like the server renderer (null: empty or invalid, the sample stays).
function display(field, value) {
  if (value === undefined || value === null || value === "") return null;
  switch (field.type) {
    case "date": {
      const time = Date.parse(value);
      return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(time) ? dateFormat.format(new Date(time)) : null;
    }
    case "datetime": {
      const time = Date.parse(value);
      return Number.isFinite(time) ? dateTimeFormat.format(new Date(time)) : null;
    }
    case "location": return locationLabel(value) || null;
    case "boolean": return value === true ? "Ya" : value === false ? "Tidak" : null;
    default: return typeof value === "string" && value.trim() ? value.trim().slice(0, field.maxLength ?? 2000) : null;
  }
}

// Fills the markers of the try-on template with the visitor's values (escaped) or the samples. photos: { field: [data URL] }.
export function buildTryOnDocument(shell, fields, values, photos) {
  const { html, defaults } = shell;
  const text = {};
  let eventDate = null;
  let eventKey = null;
  let maps = null;
  let mapsKey = null;
  for (const field of fields) {
    if (["image", "images", "audio"].includes(field.type)) continue;
    const shown = display(field, values[field.key]);
    text[field.key] = shown ?? defaults.text?.[field.key] ?? "";
    if (shown === null) continue;
    if (field.type === "datetime" && (field.key === "event_date" || !eventKey)) {
      eventDate = new Date(Date.parse(values[field.key])).toISOString();
      eventKey = field.key;
    }
    if (field.type === "location" && (field.key === "event_location" || !mapsKey)) {
      maps = mapsLink(shown);
      mapsKey = field.key;
    }
  }
  const gallery = fields.filter((field) => field.type === "images").flatMap((field) => photos[field.key] ?? []);
  // The sample gallery shows the template's design images: a design photo the visitor replaced is replaced there too.
  const replaced = new Map(fields.filter((field) => field.designSlot && photos[field.key]?.[0] && defaults.photos?.[field.key])
    .map((field) => [defaults.photos[field.key], photos[field.key][0]]));
  const galleryUrls = gallery.length ? gallery : (defaults.gallery ?? []).map((url) => replaced.get(url) ?? url);
  return html
    .replace(/@@tmk:t:([a-z][a-z0-9_]*)@@/g, (_, key) => escapeHtml(text[key] ?? ""))
    .replace(/@@tmk:event_date_iso@@/g, () => escapeHtml(eventDate ?? defaults.eventDateIso ?? ""))
    .replace(/@@tmk:maps@@/g, () => escapeHtml(maps ?? defaults.maps ?? "#"))
    .replace(/src="@@tmk:p:([a-z][a-z0-9_]*)@@"/g, (_, key) => {
      const url = photos[key]?.[0] ?? defaults.photos?.[key];
      return url ? `src="${escapeHtml(url)}"` : 'hidden=""';
    })
    .replace(/<img src="@@tmk:gallery@@"([^>]*)>/g, (_, rest) => galleryUrls.map((url) => `<img src="${escapeHtml(url)}"${rest}>`).join(""))
    .replace(/@@tmk:[a-z0-9_:]*@@/g, "");
}
