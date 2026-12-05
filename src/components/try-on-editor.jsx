"use client";

import Link from "next/link";
import { ArrowLeft, Eye, Images, PenLine, RotateCcw, ShoppingBag, Upload, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { photoTypes } from "@/lib/upload";
import {
  blobToDataUrl, clearTryOn, deleteTryOnPhoto, previewCopy, putTryOnPhoto, readTryOnPhotos, readTryOnValues, renderTryOn,
  saveTryOnValues, tryOnLimits,
} from "@/lib/try-on";
import { FieldInput, labelOf, mediaFieldTypes } from "./editor-fields";

const groups = [
  { id: "content", label: "Isian", icon: PenLine },
  { id: "photos", label: "Foto", icon: Images },
];
const previewDelay = 700;

// Values worth sending: empty strings and unchecked locations are left out so the template keeps its sample.
function filled(values) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== "" && value !== null && value !== undefined));
}

function PhotoField({ field, photos, remaining, onAdd, onRemove, busy, error }) {
  const max = field.type === "images" ? Math.min(field.maxItems ?? tryOnLimits.photos, photos.length + remaining) : 1;
  const canAdd = field.type === "images" ? photos.length < max : photos.length > 0 || remaining > 0;
  return (
    <div className="photo-field">
      <span>{labelOf(field)}</span>
      {photos.length > 0 && (
        <ul className="upload-list">
          {photos.map((photo) => (
            <li key={photo.id}>
              {/* Object URL of a local blob: next/image cannot optimize it. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={labelOf(field)} width={88} height={88} />
              <button type="button" className="icon-button" aria-label="Hapus foto" disabled={busy} onClick={() => onRemove(photo)}><X size={16} /></button>
            </li>
          ))}
        </ul>
      )}
      {canAdd && (
        <label className="upload-box">
          <Upload size={23} aria-hidden="true" />
          <span>{photos.length && field.type !== "images" ? "Ganti foto" : "Pilih foto"}</span>
          <small>JPG, PNG, atau WebP · disimpan di perangkat ini</small>
          <input type="file" accept={photoTypes.join(",")} disabled={busy} onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onAdd(field, file);
          }} />
        </label>
      )}
      {field.type === "images" && !canAdd && <small className="field-hint">Coba edit memuat hingga {tryOnLimits.photos} foto.</small>}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}

export function TryOnEditor({ template, fields }) {
  const slug = template.slug;
  const [values, setValues] = useState({});
  const [photos, setPhotos] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [persistent, setPersistent] = useState(true);
  const [group, setGroup] = useState("content");
  const [mobileView, setMobileView] = useState("edit");
  const [notice, setNotice] = useState("");
  const [photoErrors, setPhotoErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState({ html: null, loading: true, error: null });
  const urls = useRef(new Set());

  const contentFields = fields.filter((field) => !mediaFieldTypes.includes(field.type));
  const photoFields = fields.filter((field) => field.type === "image" || field.type === "images");
  const visibleGroups = photoFields.length ? groups : groups.slice(0, 1);
  const currentGroup = visibleGroups.find(({ id }) => id === group) ?? visibleGroups[0];

  // Restore what this device kept for the template (after mount: storage is not available on the server).
  useEffect(() => {
    let active = true;
    const saved = readTryOnValues(slug);
    readTryOnPhotos(slug).then(
      (stored) => Promise.all(stored.map(async (photo) => ({ ...photo, dataUrl: await blobToDataUrl(photo.preview) }))),
      () => { if (active) setPersistent(false); return []; },
    ).then((stored) => {
      if (!active) return;
      for (const photo of stored) {
        photo.url = URL.createObjectURL(photo.preview);
        urls.current.add(photo.url);
      }
      setValues(saved?.values ?? {});
      setPhotos(stored);
      setLoaded(true);
    });
    const created = urls.current;
    return () => {
      active = false;
      for (const url of created) URL.revokeObjectURL(url);
      created.clear();
    };
  }, [slug]);

  const payload = useMemo(() => {
    const byField = {};
    for (const photo of photos) (byField[photo.field] ??= []).push(photo.dataUrl);
    return { values: filled(values), photos: byField };
  }, [values, photos]);

  // Live preview: re-render shortly after the visitor stops typing. Older requests are cancelled.
  useEffect(() => {
    if (!loaded) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setPreview((current) => ({ ...current, loading: true }));
      renderTryOn(slug, payload, controller.signal).then(
        (html) => setPreview({ html, loading: false, error: null }),
        (error) => { if (error?.name !== "AbortError") setPreview((current) => ({ ...current, loading: false, error })); },
      );
    }, previewDelay);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [slug, payload, loaded]);

  function setValue(key, value) {
    const next = { ...values, [key]: value };
    setValues(next);
    saveTryOnValues(slug, filled(next));
    setNotice("");
  }

  async function addPhoto(field, file) {
    setPhotoErrors((current) => ({ ...current, [field.key]: null }));
    if (!photoTypes.includes(file.type)) {
      setPhotoErrors((current) => ({ ...current, [field.key]: "Gunakan foto JPG, PNG, atau WebP." }));
      return;
    }
    if (file.size > tryOnLimits.originalBytes) {
      setPhotoErrors((current) => ({ ...current, [field.key]: "Ukuran foto maksimal 15 MB." }));
      return;
    }
    setBusy(true);
    try {
      const small = await previewCopy(file);
      const photo = { id: `${slug}:${field.key}:${crypto.randomUUID()}`, slug, field: field.key, order: Date.now(), preview: small, original: file, name: file.name };
      const replaced = field.type === "image" ? photos.filter((item) => item.field === field.key) : [];
      if (persistent) {
        try {
          await putTryOnPhoto(photo);
          await Promise.all(replaced.map((item) => deleteTryOnPhoto(item.id)));
        } catch {
          setPersistent(false);
        }
      }
      const shown = { ...photo, url: URL.createObjectURL(small), dataUrl: await blobToDataUrl(small) };
      urls.current.add(shown.url);
      setPhotos((current) => [...current.filter((item) => !replaced.some((old) => old.id === item.id)), shown]);
    } catch {
      setPhotoErrors((current) => ({ ...current, [field.key]: "Foto tidak dapat dibaca. Coba foto lain." }));
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto(photo) {
    if (persistent) await deleteTryOnPhoto(photo.id).catch(() => {});
    setPhotos((current) => current.filter((item) => item.id !== photo.id));
  }

  async function clearAll() {
    if (!window.confirm("Hapus semua isian dan foto coba edit dari perangkat ini?")) return;
    setBusy(true);
    await clearTryOn(slug).catch(() => {});
    setValues({});
    setPhotos([]);
    setBusy(false);
    setNotice("Isian coba edit dihapus dari perangkat ini.");
  }

  function showMobileView(view) {
    setMobileView(view);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const remaining = tryOnLimits.photos - photos.length;

  return (
    <main className="editor-shell">
      <div className="editor-toolbar">
        <header className="editor-header">
          <div><Link href={`/template/${slug}`} className="icon-button" aria-label="Kembali ke detail template"><ArrowLeft size={21} /></Link><h1>Coba Edit</h1></div>
          <div>
            <button className="button button--outline editor-reset" type="button" aria-label="Hapus isian coba edit" disabled={busy || !loaded}
              onClick={clearAll}>
              <RotateCcw size={16} aria-hidden="true" /><span>Hapus isian</span>
            </button>
            <Link className="button button--forest" href={`/template/${slug}#paket`}><ShoppingBag size={16} aria-hidden="true" /> Pilih Paket</Link>
          </div>
        </header>
        <div className="editor-view-switch" role="group" aria-label="Tampilan editor">
          <button type="button" aria-pressed={mobileView === "edit"} aria-controls="editor-panel" onClick={() => showMobileView("edit")}><PenLine size={17} aria-hidden="true" /> Editor</button>
          <button type="button" aria-pressed={mobileView === "preview"} aria-controls="editor-preview" onClick={() => showMobileView("preview")}><Eye size={18} aria-hidden="true" /> Pratinjau</button>
        </div>
        <p className="notice editor-status" role="status">{notice}</p>
      </div>
      <div className="editor-workspace" data-mobile-view={mobileView}>
        <nav className="editor-nav" aria-label="Bagian coba edit">
          {visibleGroups.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setGroup(id)} aria-pressed={currentGroup.id === id}>
              <Icon size={19} aria-hidden="true" />{label}
            </button>
          ))}
        </nav>
        <section id="editor-panel" className="editor-panel" aria-labelledby="editor-section-title">
          <div className="editor-panel__title">
            <p className="eyebrow">{template.name}</p>
            <h2 id="editor-section-title">{currentGroup.label}</h2>
          </div>
          {currentGroup.id === "content" && (
            <fieldset className="editor-fields" disabled={!loaded} aria-label="Isian coba edit">
              {contentFields.length
                ? contentFields.map((field) => <FieldInput key={field.key} field={field} value={values[field.key]} onChange={(value) => setValue(field.key, value)} />)
                : <p className="field-hint">Template ini tidak memiliki isian teks.</p>}
            </fieldset>
          )}
          {currentGroup.id === "photos" && (
            <div className="editor-fields">
              {photoFields.map((field) => (
                <PhotoField key={field.key} field={field} photos={photos.filter((photo) => photo.field === field.key)} remaining={remaining}
                  onAdd={addPhoto} onRemove={removePhoto} busy={busy || !loaded} error={photoErrors[field.key]} />
              ))}
              <p className="field-hint">Foto dikecilkan untuk pratinjau. Musik bisa ditambahkan setelah membeli.</p>
            </div>
          )}
          <p className="field-hint">
            {persistent
              ? "Isian dan foto hanya disimpan di perangkat ini, tidak dikirim ke akun mana pun. Setelah membeli template ini, isian bisa dipakai di editor undangan."
              : "Penyimpanan perangkat tidak tersedia (mode privat?). Isian hanya bertahan selama halaman ini terbuka."}
          </p>
        </section>
        <aside id="editor-preview" className="editor-preview" aria-label="Pratinjau coba edit">
          <div className="phone-frame">
            {preview.html
              ? <iframe className="phone-frame__screen" srcDoc={preview.html} title={`Pratinjau ${template.name}`} sandbox="allow-scripts" />
              : <div className="phone-frame__screen phone-frame__empty">{preview.error ? preview.error.message : "Menyiapkan pratinjau…"}</div>}
            <span aria-hidden="true" className="phone-camera" />
          </div>
          <p className="field-hint" role="status">
            {preview.error && preview.html ? preview.error.message : preview.loading && preview.html ? "Memperbarui pratinjau…" : "Bagian yang belum diisi memakai contoh."}
          </p>
          <Link className="text-link" href={`/template/${slug}#paket`}>Lanjut pilih paket</Link>
        </aside>
      </div>
    </main>
  );
}
