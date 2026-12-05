"use client";

// "Coba edit" before purchase. Everything stays on this device: text values in localStorage, photos in IndexedDB
// (a small copy for the preview and the original file for the real editor after purchase). The backend only renders
// the preview and stores nothing (POST /api/catalog/templates/[slug]/try-on).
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

// Renders the demo with the visitor's values. photos: { field: [data URL] }. Returns the HTML document.
export async function renderTryOn(slug, { values, photos }, signal) {
  if (!apiUrl) throw new TryOnError(0, "NOT_CONFIGURED", "Layanan belum dikonfigurasi.");
  let response;
  try {
    response = await fetch(`${apiUrl}/api/catalog/templates/${encodeURIComponent(slug)}/try-on`, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ values, photos }), signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new TryOnError(0, "NETWORK", "Pratinjau tidak dapat dimuat. Periksa koneksi lalu coba lagi.");
  }
  const json = await response.json().catch(() => null);
  if (!response.ok || typeof json?.data?.html !== "string") {
    throw new TryOnError(response.status, json?.error?.code ?? "UNAVAILABLE",
      response.status === 429 ? "Terlalu sering memperbarui pratinjau. Tunggu sebentar." : json?.error?.message ?? "Pratinjau sedang tidak tersedia.");
  }
  return json.data.html;
}
