"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock3, MapPin, Music, Timer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DEMO_AUDIO, DEMO_WEDDING_IMAGE } from "@/lib/demo-assets";
import { startingDraft, useDrafts } from "@/lib/drafts";
import { formatDate } from "@/lib/templates";
import { InvitationCard } from "./invitation-card";
import { ShareButton } from "./share-button";

function PreviewSwitch({ icon: Icon, label, checked, onToggle, controls }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-controls={controls} onClick={onToggle}>
      <Icon size={20} aria-hidden="true" />
      {label}
      <span className="preview-switch__track" aria-hidden="true" />
    </button>
  );
}

function EventCountdown({ target }) {
  const [now, setNow] = useState(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= target) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [target]);

  if (now === null) return <p id="preview-countdown" className="preview-countdown">Menghitung waktu…</p>;

  const seconds = Math.max(0, Math.floor((target - now) / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds / 3600) % 24;
  const minutes = Math.floor(seconds / 60) % 60;
  return (
    <p id="preview-countdown" className="preview-countdown">
      {seconds > 0 ? `${days} hari · ${hours} jam · ${minutes} menit · ${seconds % 60} detik` : "Hari acara telah tiba."}
    </p>
  );
}

export function InvitationPreview({ template }) {
  const draftId = useSearchParams().get("draft");
  const [drafts] = useDrafts();
  const saved = drafts.find((draft) => draft.id === draftId && draft.template === template.slug);
  const draft = saved ?? {
    ...startingDraft(template), time: "16:00", venue: "Taman Sore", address: "Bandung",
    message: "Dengan bahagia kami mengundang kalian untuk merayakan hari istimewa ini bersama kami.",
    gallery: [DEMO_WEDDING_IMAGE.src], music: DEMO_AUDIO.id,
  };
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [countdown, setCountdown] = useState(true);
  const [musicNotice, setMusicNotice] = useState("");
  const heading = useRef(null);
  const audio = useRef(null);
  const detail = `/template/${template.slug}`;
  const editor = `/editor/${template.slug}${saved ? `?draft=${encodeURIComponent(saved.id)}` : ""}`;
  const target = Date.parse(`${draft.date}T${draft.time || "00:00"}:00+07:00`);
  const hasMusic = draft.music === DEMO_AUDIO.id;

  async function toggleMusic() {
    setMusicNotice("");
    if (!audio.current.paused) {
      audio.current.pause();
      return;
    }
    try {
      audio.current.loop = true;
      await audio.current.play();
    } catch {
      setMusicNotice("Musik belum berhasil diputar.");
    }
  }

  function openInvitation() {
    setOpen(true);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start" });
    });
  }

  return (
    <main className={`invitation-preview-page motif-${template.motif}`}>
      <header className="preview-toolbar">
        <Link className="back-link" href={saved ? "/dashboard" : detail} aria-label={saved ? "Kembali ke dashboard" : "Kembali ke detail template"}>
          <ArrowLeft size={21} aria-hidden="true" /><span>{saved ? "Dashboard" : "Detail template"}</span>
        </Link>
        <span className="preview-toolbar__label">{saved ? "Preview draf lokal" : "Preview template"}</span>
        <span className="preview-toolbar__title">Preview Undangan</span>
        <Link className="text-link preview-toolbar__editor" href={editor}>{saved ? "Edit" : "Gunakan Template"}</Link>
        <div className="preview-toolbar__share">
          <ShareButton title={saved ? "contoh undangan" : template.name} href={`${detail}/preview`} />
        </div>
      </header>
      {draftId && !saved && <p className="preview-notice" role="status">Draf ini tidak tersedia di browser. Pratinjau menampilkan contoh template.</p>}
      <div className="preview-cover">
        <h1 className="sr-only">Undangan {draft.partnerOne} dan {draft.partnerTwo}</h1>
        <div className="preview-cover__frame"><InvitationCard template={template} draft={draft} /></div>
        <div className="preview-cover__guest">
          {draft.guest && <p>Kepada {draft.guest}</p>}
          <button className="button button--forest" type="button" onClick={openInvitation} aria-expanded={open} aria-controls="invitation-event">Buka Undangan</button>
        </div>
      </div>
      <div className="preview-settings">
        {hasMusic && <PreviewSwitch icon={Music} label="Musik" checked={playing} onToggle={toggleMusic} controls="preview-music" />}
        {musicNotice && <p className="notice" role="status">{musicNotice}</p>}
        {Number.isFinite(target) && (
          <>
            <PreviewSwitch icon={Timer} label="Hitung mundur" checked={countdown} onToggle={() => setCountdown(!countdown)} controls={countdown ? "preview-countdown" : undefined} />
            {countdown && <EventCountdown target={target} />}
          </>
        )}
        <Link className="text-link" href={editor}>{saved ? "Edit undangan" : "Gunakan Template"}</Link>
      </div>
      <section id="invitation-event" className="preview-event" hidden={!open}>
        <h2 ref={heading} tabIndex={-1} className="serif-heading">Hari Bahagia</h2>
        {draft.message && <p>{draft.message}</p>}
        <ul>
          <li><CalendarDays size={20} aria-hidden="true" />{formatDate(draft.date)}</li>
          {draft.time && <li><Clock3 size={20} aria-hidden="true" />{draft.time.replace(":", ".")} WIB</li>}
          {(draft.venue || draft.address) && <li><MapPin size={20} aria-hidden="true" />{[draft.venue, draft.address].filter(Boolean).join(" · ")}</li>}
        </ul>
        {draft.gallery.length > 0 && (
          <div className="preview-gallery" aria-label="Galeri undangan">
            {draft.gallery.map((src, index) => (
              <div key={index}><Image src={src} alt={src === DEMO_WEDDING_IMAGE.src ? DEMO_WEDDING_IMAGE.alt : `Foto pernikahan ${index + 1}`} fill unoptimized /></div>
            ))}
          </div>
        )}
        {hasMusic && <audio ref={audio} id="preview-music" controls preload="none" src={DEMO_AUDIO.src}
          aria-label="Musik undangan" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />}
      </section>
    </main>
  );
}
