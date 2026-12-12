"use client";

import Link from "next/link";
import { ArrowLeft, Eye, Images, Maximize2, Minimize2, PenLine, RotateCcw, ShoppingBag, Upload, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { photoTypes } from "@/lib/upload";
import {
  blobToDataUrl, buildTryOnDocument, clearTryOn, deleteTryOnPhoto, loadTryOnShell, previewCopy, putTryOnPhoto, readTryOnPhotos,
  readTryOnValues, saveTryOnValues, tryOnLimits,
} from "@/lib/try-on";
import { FieldInput, labelOf, mediaFieldTypes } from "./editor-fields";
import { ContactAdminButton } from "./whatsapp-contact";

const groups = [
  { id: "content", label: "Isian", icon: PenLine },
  { id: "photos", label: "Foto", icon: Images },
];
const previewDelay = 400;

// Values worth keeping: empty strings and unchecked locations are left out so the template keeps its sample.
function filled(values) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== "" && value !== null && value !== undefined));
}

function PhotoField({ field, photos, fallback, remaining, onAdd, onRemove, busy, error }) {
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
      {!photos.length && fallback && (
        <figure className="photo-field__default">
          {/* Design image of the template (Supabase public URL), shown as the current photo. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fallback} alt="" width={88} height={88} />
          <figcaption>Foto bawaan template</figcaption>
        </figure>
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
  const [shell, setShell] = useState({ data: null, error: null });
  const [previewHtml, setPreviewHtml] = useState(null);
  const [fullView, setFullView] = useState(false);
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

  // The template is loaded once, with markers instead of values. No visitor data is part of this request.
  useEffect(() => {
    const controller = new AbortController();
    loadTryOnShell(slug, controller.signal).then(
      (data) => setShell({ data, error: null }),
      (error) => { if (error?.name !== "AbortError") setShell({ data: null, error }); },
    );
    return () => controller.abort();
  }, [slug]);

  const photoUrls = useMemo(() => {
    const byField = {};
    for (const photo of photos) (byField[photo.field] ??= []).push(photo.dataUrl);
    return byField;
  }, [photos]);

  // Live preview, built in the browser shortly after the visitor stops typing.
  useEffect(() => {
    if (!loaded || !shell.data) return undefined;
    const timer = window.setTimeout(() => setPreviewHtml(buildTryOnDocument(shell.data, fields, filled(values), photoUrls)), previewDelay);
    return () => window.clearTimeout(timer);
  }, [shell.data, fields, values, photoUrls, loaded]);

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

  // Full page: the invitation fills the screen under the Coba Edit header, which stays in place.
  function toggleFullView(next) {
    setFullView(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const frame = (className) => previewHtml
    ? <iframe className={className} srcDoc={previewHtml} title={`Pratinjau ${template.name}`} sandbox="allow-scripts" />
    : <div className={`${className} phone-frame__empty`}>{shell.error ? shell.error.message : "Menyiapkan pratinjau…"}</div>;

  const remaining = tryOnLimits.photos - photos.length;

  return (
    <main className={fullView ? "editor-shell editor-shell--full" : "editor-shell"}>
      <div className="editor-toolbar">
        <header className="editor-header">
          <div><Link href={`/template/${slug}`} className="icon-button" aria-label="Kembali ke detail template"><ArrowLeft size={21} /></Link><h1>Coba Edit</h1></div>
          <div>
            {fullView ? (
              <button className="button button--outline editor-reset" type="button" aria-label="Kembali ke editor" onClick={() => toggleFullView(false)}>
                <Minimize2 size={16} aria-hidden="true" /><span>Kembali edit</span>
              </button>
            ) : (
              <>
                <button className="button button--outline editor-reset" type="button" aria-label="Lihat pratinjau satu halaman penuh"
                  disabled={!previewHtml} onClick={() => toggleFullView(true)}>
                  <Maximize2 size={16} aria-hidden="true" /><span>Lihat penuh</span>
                </button>
                <button className="button button--outline editor-reset" type="button" aria-label="Hapus isian coba edit" disabled={busy || !loaded}
                  onClick={clearAll}>
                  <RotateCcw size={16} aria-hidden="true" /><span>Hapus isian</span>
                </button>
              </>
            )}
            <Link className="button button--forest" href={`/template/${slug}#paket`}><ShoppingBag size={16} aria-hidden="true" /> Pilih Paket</Link>
            <ContactAdminButton slug={slug} />
          </div>
        </header>
        {!fullView && <div className="editor-view-switch" role="group" aria-label="Tampilan editor">
          <button type="button" aria-pressed={mobileView === "edit"} aria-controls="editor-panel" onClick={() => showMobileView("edit")}><PenLine size={17} aria-hidden="true" /> Editor</button>
          <button type="button" aria-pressed={mobileView === "preview"} aria-controls="editor-preview" onClick={() => showMobileView("preview")}><Eye size={18} aria-hidden="true" /> Pratinjau</button>
        </div>}
        <p className="notice editor-status" role="status">{notice}</p>
      </div>
      {fullView ? <div className="try-on-full">{frame("try-on-full__frame")}</div> : <div className="editor-workspace" data-mobile-view={mobileView}>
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
                  fallback={field.designSlot ? shell.data?.defaults?.photos?.[field.key] : null}
                  onAdd={addPhoto} onRemove={removePhoto} busy={busy || !loaded} error={photoErrors[field.key]} />
              ))}
              <p className="field-hint">Semua foto template bisa diganti; yang tidak diganti memakai foto bawaan. Foto tetap di perangkat ini dan dikecilkan untuk pratinjau. Musik bisa ditambahkan setelah membeli.</p>
            </div>
          )}
          <p className="field-hint">
            {persistent
              ? "Isian dan foto hanya diproses dan disimpan di perangkat ini, tidak dikirim ke server. Setelah membeli template ini, Anda bisa memilih untuk memakainya di editor undangan."
              : "Penyimpanan perangkat tidak tersedia (mode privat?). Isian hanya bertahan selama halaman ini terbuka."}
          </p>
        </section>
        <aside id="editor-preview" className="editor-preview" aria-label="Pratinjau coba edit">
          <div className="phone-frame">
            {frame("phone-frame__screen")}
            <span aria-hidden="true" className="phone-camera" />
          </div>
          <p className="field-hint">Bagian yang belum diisi memakai contoh. Pratinjau dibuat di perangkat ini.</p>
          <button type="button" className="button button--outline" disabled={!previewHtml} onClick={() => toggleFullView(true)}>
            <Maximize2 size={16} aria-hidden="true" /> Lihat satu halaman penuh
          </button>
          <Link className="text-link" href={`/template/${slug}#paket`}>Lanjut pilih paket</Link>
        </aside>
      </div>}
    </main>
  );
}
