"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarDays, Eye, Heart, Images, MessageSquare, Music, PenLine, RotateCcw, Save, Settings, Upload, X } from "lucide-react";
import { useState } from "react";
import { DEMO_AUDIO, DEMO_WEDDING_IMAGE } from "@/lib/demo-assets";
import { startingDraft, useDrafts } from "@/lib/drafts";
import { InvitationCard } from "./invitation-card";

const sections = [
  { id: "couple", label: "Mempelai", icon: Heart },
  { id: "event", label: "Tanggal & Lokasi", mobileLabel: "Tanggal", icon: CalendarDays },
  { id: "gallery", label: "Galeri", icon: Images },
  { id: "music", label: "Musik", icon: Music },
  { id: "message", label: "Ucapan", icon: MessageSquare },
  { id: "settings", label: "Pengaturan", icon: Settings },
];

async function resizePhoto(file) {
  if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
    throw new Error("Pilih file gambar dengan ukuran maksimal 5 MB.");
  }
  const image = await createImageBitmap(file);
  try {
    const factor = Math.min(1, 1000 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * factor));
    canvas.height = Math.max(1, Math.round(image.height * factor));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.75);
  } finally {
    image.close();
  }
}

function PhotoUpload({ label, images, max, onAdd, onRemove, onUseDemo }) {
  return (
    <div className="photo-field">
      <span>{label}</span>
      {images.length > 0 && (
        <ul className="upload-list">
          {images.map((src, index) => (
            <li key={index}>
              <Image src={src} alt={src === DEMO_WEDDING_IMAGE.src ? DEMO_WEDDING_IMAGE.alt : `Foto ${index + 1}`} width={88} height={88} unoptimized />
              <button type="button" className="icon-button" aria-label={`Hapus foto ${index + 1}`} onClick={() => onRemove(index)}><X size={16} /></button>
            </li>
          ))}
        </ul>
      )}
      {images.length < max && <>
        <label className="upload-box">
          <Upload size={23} aria-hidden="true" />
          <span>Pilih foto</span>
          <small>JPG, PNG, atau WebP · maks. 5 MB per foto</small>
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple={max > 1} onChange={(event) => {
            const files = Array.from(event.target.files);
            event.target.value = "";
            if (files.length) onAdd(files);
          }} />
        </label>
        {!images.includes(DEMO_WEDDING_IMAGE.src) && (
          <button type="button" className="button button--outline" onClick={onUseDemo}>Pakai gambar dummy</button>
        )}
      </>}
    </div>
  );
}

export function InvitationEditor({ template }) {
  const query = useSearchParams();
  const draftId = query.get("draft");
  const [drafts, update] = useDrafts();
  const saved = drafts.find((draft) => draft.id === draftId && draft.template === template.slug);
  const [changes, setChanges] = useState({});
  const [section, setSection] = useState("couple");
  const [mobileView, setMobileView] = useState("edit");
  const [notice, setNotice] = useState("");
  const [processing, setProcessing] = useState(false);
  const draft = { ...(saved ?? startingDraft(template)), ...changes };
  const music = draft.music === DEMO_AUDIO.id ? DEMO_AUDIO.id : "";
  const previewUrl = `/template/${template.slug}/preview`;
  const currentSection = sections.find(({ id }) => id === section);

  function patch(next) {
    setChanges((current) => ({ ...current, ...next }));
    setNotice("");
  }

  function showMobileView(view) {
    setMobileView(view);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function field(key, label, type = "text", className = "") {
    return (
      <label className={`editor-field ${className}`}>
        {label}
        <input type={type} value={draft[key]} maxLength={type === "text" ? 120 : undefined} onChange={(event) => patch({ [key]: event.target.value })} />
      </label>
    );
  }

  async function addPhotos(files, gallery = false) {
    setProcessing(true);
    setNotice("");
    try {
      const available = gallery ? 4 - draft.gallery.length : 1;
      if (files.length > available) {
        setNotice(`Pilih maksimal ${available} foto lagi.`);
        return;
      }
      const photos = await Promise.all(files.map(resizePhoto));
      patch(gallery ? { gallery: [...draft.gallery, ...photos] } : { photo: photos[0] });
    } catch (error) {
      setNotice(error.message || "Foto gagal dibuka.");
    } finally {
      setProcessing(false);
    }
  }

  function save() {
    if (!draft.partnerOne.trim() || !draft.partnerTwo.trim()) {
      setSection("couple");
      showMobileView("edit");
      setNotice("Isi nama kedua mempelai sebelum menyimpan.");
      return;
    }
    const id = saved?.id ?? crypto.randomUUID();
    const next = { ...draft, id, music, partnerOne: draft.partnerOne.trim(), partnerTwo: draft.partnerTwo.trim() };
    const ok = update((current) => [next, ...current.filter((item) => item.id !== id)]);
    if (!ok) {
      setNotice("Penyimpanan browser penuh atau tidak tersedia. Coba kurangi jumlah foto.");
      return;
    }
    if (id !== draftId) window.history.replaceState(null, "", `/editor/${template.slug}?draft=${encodeURIComponent(id)}`);
    setChanges({});
    setNotice(draft.status === "active" ? "Undangan aktif di dashboard demo." : "Draf tersimpan di browser ini.");
  }

  return (
    <main className="editor-shell">
      <div className="editor-toolbar">
        <header className="editor-header">
          <div><Link href="/dashboard" className="icon-button" aria-label="Kembali ke dashboard"><ArrowLeft size={21} /></Link><h1>Edit Undangan</h1></div>
          <div>
            <button className="button button--outline editor-reset" type="button" aria-label="Reset" disabled={processing}
              onClick={() => { setChanges({}); setNotice("Perubahan dikembalikan ke versi tersimpan."); }}>
              <RotateCcw size={16} aria-hidden="true" /><span>Reset</span>
            </button>
            <button className="button button--forest" type="button" disabled={processing} onClick={save}><Save size={16} aria-hidden="true" /> Simpan</button>
          </div>
        </header>
        <div className="editor-view-switch" role="group" aria-label="Tampilan editor">
          <button type="button" aria-pressed={mobileView === "edit"} aria-controls="editor-panel" onClick={() => showMobileView("edit")}>
            <PenLine size={17} aria-hidden="true" /> Editor
          </button>
          <button type="button" aria-pressed={mobileView === "preview"} aria-controls="editor-preview" onClick={() => showMobileView("preview")}>
            <Eye size={18} aria-hidden="true" /> Pratinjau
          </button>
        </div>
        <p className="notice editor-status" role="status">{processing ? "Menyiapkan foto…" : notice}</p>
      </div>
      <div className="editor-workspace" data-mobile-view={mobileView}>
        <nav className="editor-nav" aria-label="Bagian editor">
          {sections.map(({ id, label, mobileLabel, icon: Icon }) => (
            <button key={id} type="button" onClick={() => { setSection(id); setNotice(""); }} aria-pressed={section === id} disabled={processing}>
              <Icon size={19} aria-hidden="true" />
              {mobileLabel ? <><span className="editor-nav__wide-label">{label}</span><span className="editor-nav__short-label">{mobileLabel}</span></> : label}
            </button>
          ))}
        </nav>
        <section id="editor-panel" className="editor-panel" aria-labelledby="editor-section-title">
          <div className="editor-panel__title">
            <p className="eyebrow">{template.name}</p>
            <h2 id="editor-section-title">{currentSection.label}</h2>
          </div>
          <fieldset className="editor-fields" disabled={processing} aria-label={currentSection.label}>
            {section === "couple" && <>
              {field("partnerOne", "Nama mempelai pertama")}
              {field("partnerTwo", "Nama mempelai kedua")}
              {field("date", "Tanggal acara", "date", "editor-field--couple-date")}
              <PhotoUpload label="Foto sampul" images={draft.photo ? [draft.photo] : []} max={1} onAdd={addPhotos}
                onRemove={() => patch({ photo: "" })} onUseDemo={() => patch({ photo: DEMO_WEDDING_IMAGE.src })} />
            </>}
            {section === "event" && <>
              {field("date", "Tanggal acara", "date")}
              {field("time", "Waktu acara", "time")}
              {field("venue", "Nama tempat")}
              {field("address", "Alamat lokasi")}
            </>}
            {section === "gallery" && <PhotoUpload label="Galeri undangan (maks. 4 foto)" images={draft.gallery} max={4}
              onAdd={(files) => addPhotos(files, true)} onRemove={(index) => patch({ gallery: draft.gallery.filter((_, item) => item !== index) })}
              onUseDemo={() => patch({ gallery: [...draft.gallery, DEMO_WEDDING_IMAGE.src] })} />}
            {section === "music" && <>
              <label className="editor-field">Musik undangan
                <select value={music} onChange={(event) => patch({ music: event.target.value })}>
                  <option value="">Tanpa musik</option>
                  <option value={DEMO_AUDIO.id}>Nada senja (demo)</option>
                </select>
              </label>
              {music && <audio controls preload="none" src={DEMO_AUDIO.src} aria-label="Pratinjau musik demo" />}
            </>}
            {section === "message" && <label className="editor-field">Ucapan untuk tamu
              <textarea value={draft.message} rows={5} maxLength={500} onChange={(event) => patch({ message: event.target.value })} />
            </label>}
            {section === "settings" && <>
              {field("guest", "Sapaan penerima")}
              <label className="editor-field">Status di dashboard
                <select value={draft.status} onChange={(event) => patch({ status: event.target.value })}>
                  <option value="draft">Draf</option><option value="active">Aktif (demo)</option>
                </select>
              </label>
              <p className="field-hint">Pratinjau draf dapat dibuka di browser yang menyimpan undangan ini.</p>
            </>}
          </fieldset>
        </section>
        <aside id="editor-preview" className="editor-preview" aria-label="Pratinjau sampul">
          <div className="phone-frame">
            <InvitationCard template={template} draft={draft} />
            <span aria-hidden="true" className="phone-camera" />
          </div>
          <Link className="text-link" href={saved ? `${previewUrl}?draft=${encodeURIComponent(saved.id)}` : previewUrl}>{saved ? "Buka preview tersimpan" : "Buka preview contoh"}</Link>
        </aside>
      </div>
    </main>
  );
}
