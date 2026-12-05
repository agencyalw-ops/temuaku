"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Eye, Globe2, Images, LayoutTemplate, PenLine, RefreshCw, RotateCcw, Save, Upload, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, apiFetch, errorMessage, newIdempotencyKey, useApi } from "@/lib/api";
import { formatBytes, formatDateTime } from "@/lib/templates";
import { useSession } from "@/lib/supabase";
import { musicTypes, photoTypes, uploadToSignedUrl } from "@/lib/upload";
import { clearTryOn, readTryOnPhotos, readTryOnValues } from "@/lib/try-on";
import { SignInRequired } from "./account";
import { FieldInput, labelOf, mediaFieldTypes, prettify } from "./editor-fields";
import { VerificationNotice } from "./checkout";
import { ShareButton } from "./share-button";

const groups = [
  { id: "content", label: "Isian", icon: PenLine },
  { id: "media", label: "Foto & Musik", mobileLabel: "Media", icon: Images },
  { id: "sections", label: "Bagian", icon: LayoutTemplate },
  { id: "publish", label: "Terbitkan", icon: Globe2 },
];
const sectionLabels = { opening: "Pembuka", cover: "Sampul", couple: "Mempelai", event: "Acara", gallery: "Galeri", music: "Musik", story: "Cerita", closing: "Penutup", maps: "Peta", countdown: "Hitung mundur" };

const without = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));

function MediaThumb({ item, onRemove, disabled }) {
  return (
    <li>
      {item.type === "PHOTO"
        ? (item.url ? <Image src={item.url} alt="Foto undangan" width={88} height={88} unoptimized /> : <span className="upload-placeholder">Foto</span>)
        : <audio controls preload="none" src={item.url ?? undefined} aria-label="Musik undangan" />}
      <button type="button" className="icon-button" aria-label="Hapus media" disabled={disabled} onClick={() => onRemove(item)}><X size={16} /></button>
    </li>
  );
}

function MediaField({ field, ids, mediaById, upload, onUpload, onRetry, onRemove, disabled, limits, error }) {
  const isAudio = field.type === "audio";
  const max = field.type === "images" ? Math.min(field.maxItems ?? limits.maxPhotos, limits.maxPhotos) : 1;
  const photosLeft = limits.maxPhotos - limits.photosUsed;
  const canAdd = field.type === "images" ? ids.length < max && photosLeft > 0 : true;
  const accept = (isAudio ? musicTypes : photoTypes).join(",");
  const current = ids.map((id) => mediaById.get(id) ?? { id, type: isAudio ? "MUSIC" : "PHOTO" });
  return (
    <div className="photo-field">
      <span>{labelOf(field)}{field.required && " *"}</span>
      {current.length > 0 && <ul className="upload-list">{current.map((item) => <MediaThumb key={item.id} item={item} onRemove={onRemove} disabled={disabled} />)}</ul>}
      {upload && (
        <div className="upload-progress" role="status">
          {upload.status === "failed" ? <>
            <span className="field-error">{upload.message}</span>
            <button type="button" className="text-link" onClick={onRetry}>Coba lagi</button>
          </> : <>
            <progress max={100} value={upload.progress} aria-label={`Mengunggah ${upload.name}`} />
            <span>{upload.status === "verifying" ? "Memverifikasi file…" : `Mengunggah ${upload.progress}%`}</span>
          </>}
        </div>
      )}
      {canAdd && !upload && (
        <label className="upload-box">
          <Upload size={23} aria-hidden="true" />
          <span>{current.length && field.type !== "images" ? "Ganti file" : isAudio ? "Pilih musik" : "Pilih foto"}</span>
          <small>{isAudio ? `MP3, M4A, atau OGG · maks. ${formatBytes(limits.maxMusicBytes)}` : `JPG, PNG, atau WebP · sisa kuota ${photosLeft} foto`}</small>
          <input type="file" accept={accept} disabled={disabled} onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onUpload(field, file);
          }} />
        </label>
      )}
      {field.type === "images" && !canAdd && <small className="field-hint">Batas foto paket sudah tercapai ({limits.maxPhotos} foto).</small>}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}

export function InvitationEditor({ invitationId }) {
  const { status, session } = useSession();
  const editor = useApi(`invitations/${invitationId}/editor`);
  const mediaList = useApi(`invitations/${invitationId}/media`);
  const [server, setServer] = useState(null);
  const [draft, setDraft] = useState(null);
  const [group, setGroup] = useState("content");
  const [mobileView, setMobileView] = useState("edit");
  const [notice, setNotice] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploads, setUploads] = useState({});
  const [preview, setPreview] = useState({ url: null, revision: null, error: null });
  const [published, setPublished] = useState(null);
  const [lastError, setLastError] = useState(null);
  const [publishKey, setPublishKey] = useState(null);
  const [tryOn, setTryOn] = useState(null);

  // Server state wins whenever a fresh editor payload arrives (initial load, reload after a conflict).
  const state = server ?? editor.data;
  const values = draft?.values ?? state?.values ?? {};
  const prefs = draft?.prefs ?? state?.sectionPreferences ?? {};
  const dirty = draft !== null;
  const mediaById = new Map((mediaList.data ?? state?.media ?? []).map((item) => [item.id, item]));
  const revision = state?.revision;

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // "Coba edit" values kept on this device for the same template (before purchase) can be taken over once.
  const templateSlug = state?.template?.slug;
  useEffect(() => {
    if (!templateSlug) return undefined;
    let active = true;
    const saved = readTryOnValues(templateSlug);
    readTryOnPhotos(templateSlug).catch(() => []).then((photos) => {
      if (active && (Object.keys(saved?.values ?? {}).length || photos.length)) setTryOn({ values: saved?.values ?? {}, photos, status: "offer" });
    });
    return () => { active = false; };
  }, [templateSlug]);

  // Signed preview link for the saved revision (refreshed after each save).
  useEffect(() => {
    if (revision === undefined || !state?.actions.preview.allowed) return undefined;
    const controller = new AbortController();
    apiFetch(`invitations/${invitationId}/preview`, { signal: controller.signal }).then(
      ({ data }) => setPreview({ url: data.url, revision, error: null }),
      (error) => { if (error?.name !== "AbortError") setPreview({ url: null, revision, error }); },
    );
    return () => controller.abort();
  }, [invitationId, revision, state?.actions.preview.allowed]);

  if (status !== "signed-in" && status !== "loading") return <SignInRequired />;
  if (editor.error && !state) {
    return (
      <main className="shell text-page">
        <h1 className="serif-heading">Edit Undangan</h1>
        <p role="alert">{errorMessage(editor.error)}</p>
        <div className="detail-actions">
          <button type="button" className="button button--outline" onClick={editor.reload}>Coba lagi</button>
          <Link className="button button--forest" href="/dashboard">Dashboard</Link>
        </div>
      </main>
    );
  }
  if (!state) return <main className="shell text-page"><h1 className="serif-heading">Edit Undangan</h1><p role="status">Menyiapkan editor…</p></main>;

  const editable = state.actions.edit.allowed;
  const mediaEditable = state.actions.uploadMedia.allowed;
  const contentFields = state.fields.filter((field) => !mediaFieldTypes.includes(field.type));
  const mediaFields = state.fields.filter((field) => mediaFieldTypes.includes(field.type));
  const currentGroup = groups.find(({ id }) => id === group);

  function change(next) {
    setDraft({ values: { ...values, ...(next.values ?? {}) }, prefs: { ...prefs, ...(next.prefs ?? {}) } });
    setNotice("");
  }

  function setValue(key, value) {
    change({ values: { [key]: value } });
    setFieldErrors((current) => without(current, `personalization.${key}`));
  }

  function applyServer(next) {
    setServer(next);
    setDraft(null);
    setStale(false);
  }

  async function reloadLatest() {
    setBusy(true);
    try {
      const { data } = await apiFetch(`invitations/${invitationId}/editor`);
      applyServer(data);
      setFieldErrors({});
      mediaList.reload();
      setNotice("Versi terbaru dimuat.");
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function handleError(error) {
    setLastError(error);
    if (error instanceof ApiError && error.code === "STALE_REVISION") {
      setStale(true);
      setNotice(error.message);
      return;
    }
    if (error instanceof ApiError && error.fields) setFieldErrors(error.fields);
    setNotice(errorMessage(error));
  }

  // Saves the whole personalization at the expected revision. Returns the new editor state or null.
  async function save(nextValues = values, nextPrefs = prefs, atRevision = revision) {
    setBusy(true);
    setLastError(null);
    try {
      const { data } = await apiFetch(`invitations/${invitationId}/content`, { method: "PATCH",
        body: { revision: atRevision, personalization: nextValues, sectionPreferences: nextPrefs } });
      applyServer(data);
      setFieldErrors({});
      setNotice("Perubahan tersimpan.");
      return data;
    } catch (error) {
      handleError(error);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function ensureSaved() {
    if (!dirty) return state;
    return save();
  }

  async function startUpload(field, file) {
    const isAudio = field.type === "audio";
    if (!(isAudio ? musicTypes : photoTypes).includes(file.type)) {
      setFieldErrors({ [`personalization.${field.key}`]: isAudio ? "Gunakan file MP3, M4A, atau OGG." : "Gunakan foto JPG, PNG, atau WebP." });
      return;
    }
    if (isAudio && file.size > Number(state.limits.maxMusicBytes)) {
      setFieldErrors({ [`personalization.${field.key}`]: `Ukuran musik maksimal ${formatBytes(state.limits.maxMusicBytes)}.` });
      return;
    }
    const base = await ensureSaved();
    if (!base) return;
    await uploadMedia(field, file, base);
  }

  // Uploads one file into a field on top of the given editor state. Returns the newest editor state, or null on failure.
  async function uploadMedia(field, file, base) {
    const replaceMediaId = field.type === "images" ? undefined : (typeof base.values[field.key] === "string" ? base.values[field.key] : undefined);
    const set = (patch) => setUploads((current) => ({ ...current, [field.key]: { ...current[field.key], ...patch } }));
    set({ name: file.name, file, field, progress: 0, status: "uploading", message: "" });
    let sessionId = null;
    try {
      const { data: session } = await apiFetch(`invitations/${invitationId}/media/upload-session`, { method: "POST",
        body: { slotKey: field.key, mimeType: file.type, size: file.size, ...(replaceMediaId && { replaceMediaId }) } });
      sessionId = session.sessionId;
      await uploadToSignedUrl(session.uploadUrl, file, (progress) => set({ progress }));
      set({ status: "verifying", progress: 100 });
      const { data: done } = await apiFetch(`invitations/${invitationId}/media/complete`, { method: "POST", body: { sessionId } });
      sessionId = null;
      setUploads((current) => without(current, field.key));
      const fresh = (await apiFetch(`invitations/${invitationId}/editor`)).data;
      if (replaceMediaId) {
        applyServer(fresh);
        mediaList.reload();
        return fresh;
      }
      // New media is attached to the invitation; put its id into the field at the revision returned by complete.
      const nextValue = field.type === "images" ? [...(Array.isArray(fresh.values[field.key]) ? fresh.values[field.key] : []), done.media.id] : done.media.id;
      const saved = await save({ ...fresh.values, [field.key]: nextValue }, fresh.sectionPreferences, fresh.revision);
      mediaList.reload();
      return saved;
    } catch (error) {
      if (sessionId) apiFetch(`invitations/${invitationId}/media/uploads/${sessionId}`, { method: "DELETE" }).catch(() => {});
      const message = error instanceof ApiError ? error.message : "Upload terputus. Periksa koneksi lalu coba lagi.";
      set({ status: "failed", message });
      return null;
    }
  }

  // Takes over the "Coba edit" values of this device: text fields of the manifest first (one save), then the original
  // photos through the normal media upload, within the bundle's photo limit. The local copy is removed afterwards.
  async function applyTryOn() {
    if (!tryOn || !editable) return;
    setTryOn({ ...tryOn, status: "busy" });
    const known = new Map(state.fields.map((field) => [field.key, field]));
    const taken = Object.fromEntries(Object.entries(tryOn.values).filter(([key]) => known.has(key) && !mediaFieldTypes.includes(known.get(key).type)));
    let base = await save({ ...values, ...taken }, prefs);
    let skipped = 0;
    let failed = 0;
    if (base && mediaEditable) {
      let room = base.limits.maxPhotos - base.limits.photosUsed;
      for (const photo of tryOn.photos) {
        const field = known.get(photo.field);
        const file = photo.original instanceof Blob ? new File([photo.original], photo.name || "foto", { type: photo.original.type }) : null;
        if (!field || !["image", "images"].includes(field.type) || !file || !photoTypes.includes(file.type)) { skipped++; continue; }
        const replacing = field.type === "image" && typeof base.values[field.key] === "string";
        if (!replacing && room <= 0) { skipped++; continue; }
        const next = await uploadMedia(field, file, base);
        if (!next) { failed++; break; }
        base = next;
        if (!replacing) room--;
      }
    } else if (base) {
      skipped = tryOn.photos.length;
    }
    if (!base || failed) {
      setTryOn({ ...tryOn, status: "offer" });
      return;
    }
    await clearTryOn(templateSlug).catch(() => {});
    setTryOn(null);
    setNotice(skipped ? `Isian coba edit dipakai. ${skipped} foto tidak dipindahkan (batas paket atau slot tidak tersedia).` : "Isian coba edit dipakai dan tersimpan.");
  }

  async function removeMedia(item) {
    if (!window.confirm("Hapus media ini dari undangan?")) return;
    if (dirty && !(await save())) return;
    setBusy(true);
    try {
      await apiFetch(`invitations/${invitationId}/media/${item.id}`, { method: "DELETE" });
      await reloadLatest();
      setNotice("Media dihapus.");
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    const base = await ensureSaved();
    if (!base) return;
    const key = publishKey?.revision === base.revision ? publishKey.key : newIdempotencyKey("publish");
    setPublishKey({ revision: base.revision, key });
    setBusy(true);
    setLastError(null);
    try {
      const { data } = await apiFetch(`invitations/${invitationId}/publish`, { method: "POST", idempotencyKey: key, body: { revision: base.revision, idempotencyKey: key } });
      setPublished(data);
      setNotice("Undangan sudah terbit.");
      await reloadLatest();
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  async function resetAll() {
    if (!window.confirm("Kosongkan semua isian dan tampilkan kembali semua bagian? Media yang sudah diunggah tetap tersimpan.")) return;
    setBusy(true);
    try {
      const { data } = await apiFetch(`invitations/${invitationId}/reset`, { method: "POST", body: { revision, confirm: true } });
      applyServer(data);
      setNotice("Isian dikembalikan ke awal.");
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  function showMobileView(view) {
    setMobileView(view);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function input(field) {
    return <FieldInput key={field.key} field={field} value={values[field.key]} error={fieldErrors[`personalization.${field.key}`]}
      onChange={(value) => setValue(field.key, value)} />;
  }

  const issues = Object.entries(state.completeness.issues ?? {});
  const fieldLabel = (path) => {
    const key = path.replace(/^personalization\./, "");
    const field = state.fields.find((item) => item.key === key);
    return field ? labelOf(field) : prettify(key);
  };

  return (
    <main className="editor-shell">
      <div className="editor-toolbar">
        <header className="editor-header">
          <div><Link href="/dashboard" className="icon-button" aria-label="Kembali ke dashboard"><ArrowLeft size={21} /></Link><h1>Edit Undangan</h1></div>
          <div>
            <button className="button button--outline editor-reset" type="button" aria-label="Batalkan perubahan" disabled={busy || !dirty}
              onClick={() => { setDraft(null); setFieldErrors({}); setNotice("Perubahan yang belum disimpan dibatalkan."); }}>
              <RotateCcw size={16} aria-hidden="true" /><span>Batalkan</span>
            </button>
            <button className="button button--forest" type="button" disabled={busy || !dirty || !editable || stale} onClick={() => save()}>
              <Save size={16} aria-hidden="true" /> {busy ? "Menyimpan…" : "Simpan"}
            </button>
          </div>
        </header>
        <div className="editor-view-switch" role="group" aria-label="Tampilan editor">
          <button type="button" aria-pressed={mobileView === "edit"} aria-controls="editor-panel" onClick={() => showMobileView("edit")}><PenLine size={17} aria-hidden="true" /> Editor</button>
          <button type="button" aria-pressed={mobileView === "preview"} aria-controls="editor-preview" onClick={() => showMobileView("preview")}><Eye size={18} aria-hidden="true" /> Pratinjau</button>
        </div>
        <p className="notice editor-status" role="status">{notice || (dirty ? "Ada perubahan yang belum disimpan." : "")}</p>
        {stale && (
          <div className="notice-box" role="alert">
            <p>Undangan ini diubah di tab atau perangkat lain. Muat versi terbaru untuk melanjutkan; perubahan yang belum tersimpan di sini akan dibuang.</p>
            <button type="button" className="button button--outline" onClick={reloadLatest} disabled={busy}><RefreshCw size={16} aria-hidden="true" /> Muat versi terbaru</button>
          </div>
        )}
        {!editable && <p className="notice editor-status">{state.actions.edit.message}</p>}
        {tryOn && editable && (
          <div className="notice-box" role="status">
            <p>Ada isian dari <strong>Coba edit</strong> template ini di perangkat ini
              {tryOn.photos.length ? ` (${tryOn.photos.length} foto)` : ""}. Pakai untuk mengisi undangan? Isian yang sama di sini akan diganti.</p>
            <div className="detail-actions">
              <button type="button" className="button button--forest" onClick={applyTryOn} disabled={busy || stale || tryOn.status === "busy"}>
                {tryOn.status === "busy" ? "Memindahkan…" : "Pakai isian"}
              </button>
              <button type="button" className="button button--outline" onClick={() => setTryOn(null)} disabled={tryOn.status === "busy"}>Nanti saja</button>
            </div>
          </div>
        )}
      </div>
      <div className="editor-workspace" data-mobile-view={mobileView}>
        <nav className="editor-nav" aria-label="Bagian editor">
          {groups.map(({ id, label, mobileLabel, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setGroup(id)} aria-pressed={group === id}>
              <Icon size={19} aria-hidden="true" />
              {mobileLabel ? <><span className="editor-nav__wide-label">{label}</span><span className="editor-nav__short-label">{mobileLabel}</span></> : label}
            </button>
          ))}
        </nav>
        <section id="editor-panel" className="editor-panel" aria-labelledby="editor-section-title">
          <div className="editor-panel__title">
            <p className="eyebrow">{state.template.name}</p>
            <h2 id="editor-section-title">{currentGroup.label}</h2>
          </div>
          {group === "content" && (
            <fieldset className="editor-fields" disabled={!editable || busy || stale} aria-label="Isian undangan">
              {contentFields.length ? contentFields.map(input) : <p className="field-hint">Template ini tidak memiliki isian teks.</p>}
            </fieldset>
          )}
          {group === "media" && (
            <div className="editor-fields">
              {!mediaEditable && <p className="field-hint">{state.actions.uploadMedia.message}</p>}
              {mediaList.error && <p className="field-error">{errorMessage(mediaList.error)} <button type="button" className="text-link" onClick={mediaList.reload}>Muat ulang</button></p>}
              {mediaFields.length ? mediaFields.map((field) => {
                const value = values[field.key];
                const ids = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
                return (
                  <MediaField key={field.key} field={field} ids={ids} mediaById={mediaById} limits={state.limits} upload={uploads[field.key]}
                    error={fieldErrors[`personalization.${field.key}`]} disabled={!mediaEditable || busy || stale}
                    onUpload={startUpload} onRemove={removeMedia}
                    onRetry={() => { const upload = uploads[field.key]; setUploads((current) => without(current, field.key)); startUpload(upload.field, upload.file); }} />
                );
              }) : <p className="field-hint">Template ini tidak memiliki slot foto atau musik.</p>}
              {mediaFields.some((field) => field.designSlot) && <p className="field-hint">Foto desain template (misalnya foto cover) boleh diganti; bila dikosongkan, foto bawaan template yang tampil.</p>}
              <p className="field-hint">Foto: {state.limits.photosUsed} dari {state.limits.maxPhotos} terpakai. Foto diubah ke WebP dan metadata lokasi dihapus otomatis.</p>
            </div>
          )}
          {group === "sections" && (
            <fieldset className="editor-fields" disabled={!editable || busy || stale} aria-label="Bagian undangan">
              {state.sections.map((section) => (
                <label key={section.key} className="editor-field editor-field--check">
                  <input type="checkbox" checked={section.required || prefs[section.key] !== false} disabled={section.required}
                    onChange={(event) => change({ prefs: { [section.key]: event.target.checked } })} />
                  {sectionLabels[section.key] ?? prettify(section.key)}{section.required && " (wajib)"}
                </label>
              ))}
              <button type="button" className="button button--outline" onClick={resetAll}>Kosongkan semua isian</button>
            </fieldset>
          )}
          {group === "publish" && (
            <div className="editor-fields">
              {state.state === "PUBLISHED" || published?.publicUrl ? (
                <PublishedLink invitationId={invitationId} url={published?.publicUrl} />
              ) : (
                <>
                  {issues.length > 0 && (
                    <div>
                      <p>Lengkapi isian berikut sebelum terbit:</p>
                      <ul className="issue-list">{issues.map(([path, message]) => <li key={path}><strong>{fieldLabel(path)}</strong>: {message}</li>)}</ul>
                    </div>
                  )}
                  {!state.actions.publish.allowed && <p className="field-hint">{state.actions.publish.message}</p>}
                  {lastError?.code === "EMAIL_NOT_VERIFIED" && <VerificationNotice email={session?.user?.email} />}
                  <button type="button" className="button button--forest" onClick={publish}
                    disabled={busy || stale || !state.actions.publish.allowed || (!state.completeness.ready && !dirty)}>
                    <Globe2 size={16} aria-hidden="true" /> {busy ? "Memproses…" : dirty ? "Simpan & terbitkan" : "Terbitkan"}
                  </button>
                  <p className="field-hint">Masa aktif paket mulai dihitung saat pertama kali terbit.</p>
                </>
              )}
            </div>
          )}
        </section>
        <aside id="editor-preview" className="editor-preview" aria-label="Pratinjau undangan">
          <div className="phone-frame">
            {preview.url ? <iframe key={preview.url} className="phone-frame__screen" src={preview.url} title="Pratinjau undangan" sandbox="allow-scripts allow-same-origin" />
              : <div className="phone-frame__screen phone-frame__empty">{preview.error ? errorMessage(preview.error) : "Menyiapkan pratinjau…"}</div>}
            <span aria-hidden="true" className="phone-camera" />
          </div>
          {dirty && <p className="field-hint">Pratinjau menampilkan versi tersimpan.</p>}
          <Link className="text-link" href={`/undangan/${invitationId}/preview`}>Buka pratinjau penuh</Link>
        </aside>
      </div>
    </main>
  );
}

function PublishedLink({ invitationId, url }) {
  const { data } = useApi(url ? null : `invitations/${invitationId}`);
  const publicUrl = url ?? data?.publicUrl;
  if (!publicUrl) return <p role="status">Memuat tautan undangan…</p>;
  return (
    <div className="published-link">
      <p>Undangan sudah terbit di:</p>
      <p><a className="text-link" href={publicUrl} target="_blank" rel="noopener noreferrer">{publicUrl}</a></p>
      <ShareButton title="Undangan kami" href={publicUrl} />
      {data?.expiredAt && <p className="field-hint">Aktif hingga {formatDateTime(data.expiredAt)}.</p>}
    </div>
  );
}
