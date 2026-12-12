"use client";

import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/api";
import { ShareButton } from "./share-button";
import { ContactAdminButton } from "./whatsapp-contact";
import { SignInRequired } from "./account";
import { useSession } from "@/lib/supabase";

// Public demo preview: the real template rendered by the backend with sample data (no purchase rights).
export function TemplateDemoPreview({ template, src }) {
  const detail = `/template/${template.slug}`;
  return (
    <main className="invitation-preview-page invitation-preview-page--frame">
      <header className="preview-toolbar">
        <Link className="back-link" href={detail} aria-label="Kembali ke detail template">
          <ArrowLeft size={21} aria-hidden="true" /><span>Detail template</span>
        </Link>
        <span className="preview-toolbar__label">Preview template · data contoh</span>
        <span className="preview-toolbar__title">{template.name}</span>
        <Link className="text-link preview-toolbar__editor" href={`${detail}/coba`}>Coba Edit</Link>
        <Link className="text-link preview-toolbar__editor" href={`${detail}#paket`}>Pilih Paket</Link>
        <div className="preview-toolbar__share">
          <ShareButton title={template.name} href={`${detail}/preview`} />
        </div>
        <ContactAdminButton slug={template.slug} />
      </header>
      <iframe className="preview-frame" src={src} title={`Preview ${template.name}`} sandbox="allow-scripts allow-same-origin allow-popups" />
    </main>
  );
}

// Private draft preview for the owner. The backend issues a short-lived signed link because an iframe cannot send the
// bearer token; the link is refreshed when it expires.
export function OwnerPreview({ invitationId }) {
  const { status } = useSession();
  const [preview, setPreview] = useState({ url: null, error: null, version: 0 });

  useEffect(() => {
    if (status !== "signed-in") return undefined;
    const controller = new AbortController();
    apiFetch(`invitations/${invitationId}/preview`, { signal: controller.signal }).then(
      ({ data }) => setPreview((current) => ({ ...current, url: data.url, expiresAt: data.expiresAt, error: null })),
      (error) => { if (error?.name !== "AbortError") setPreview((current) => ({ ...current, url: null, error })); },
    );
    return () => controller.abort();
  }, [invitationId, status, preview.version]);

  if (status !== "signed-in" && status !== "loading") return <SignInRequired />;
  const reload = () => setPreview((current) => ({ ...current, version: current.version + 1 }));

  return (
    <main className="invitation-preview-page invitation-preview-page--frame">
      <header className="preview-toolbar">
        <Link className="back-link" href="/dashboard" aria-label="Kembali ke dashboard">
          <ArrowLeft size={21} aria-hidden="true" /><span>Dashboard</span>
        </Link>
        <span className="preview-toolbar__label">Pratinjau pribadi · belum tentu terbit</span>
        <span className="preview-toolbar__title">Preview Undangan</span>
        <Link className="text-link preview-toolbar__editor" href={`/editor/${invitationId}`}>Edit</Link>
        <button type="button" className="icon-button" onClick={reload} aria-label="Muat ulang pratinjau"><RefreshCw size={18} aria-hidden="true" /></button>
      </header>
      {preview.error ? (
        <div className="shell text-page" role="alert">
          <p>{errorMessage(preview.error)}</p>
          <button type="button" className="button button--outline" onClick={reload}>Coba lagi</button>
        </div>
      ) : preview.url ? (
        <iframe key={preview.url} className="preview-frame" src={preview.url} title="Pratinjau undangan" sandbox="allow-scripts allow-same-origin allow-popups" />
      ) : <p className="shell text-page" role="status">Menyiapkan pratinjau…</p>}
    </main>
  );
}
