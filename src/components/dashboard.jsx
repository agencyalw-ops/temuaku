"use client";

import Link from "next/link";
import { Archive, ArrowUpRight, Ellipsis, FileText, Heart, House, LayoutTemplate, Plus, SquarePen, UserRound } from "lucide-react";
import { useId, useState } from "react";
import { MobileNavigation, Wordmark } from "./site-navigation";
import { InvitationCard } from "./invitation-card";
import { findTemplate } from "@/lib/templates";
import { useDrafts } from "@/lib/drafts";

const views = [
  { id: "home", label: "Beranda", icon: House },
  { id: "invitations", label: "Undangan Saya", icon: LayoutTemplate },
  { id: "archive", label: "Arsip", icon: Archive },
];

function DraftRow({ draft, changeStatus }) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsId = useId();
  const template = findTemplate(draft.template);
  const editor = `/editor/${template.slug}?draft=${encodeURIComponent(draft.id)}`;
  const preview = `/template/${template.slug}/preview?draft=${encodeURIComponent(draft.id)}`;
  const status = { active: "Aktif", draft: "Draf", archived: "Diarsipkan" }[draft.status];

  return (
    <article className="draft-row">
      <div className="draft-thumbnail" aria-hidden="true"><InvitationCard template={template} draft={draft} /></div>
      <div className="draft-row__copy">
        <h3>{draft.partnerOne} &amp; {draft.partnerTwo}</h3>
        <p>{template.name} <span className={`status-badge status-badge--${draft.status}`}>{status}</span></p>
      </div>
      <button type="button" className="icon-button draft-row__trigger"
        aria-label={`Aksi untuk ${draft.partnerOne} dan ${draft.partnerTwo}`} aria-expanded={actionsOpen}
        aria-controls={actionsId} onClick={() => setActionsOpen(!actionsOpen)}>
        <Ellipsis size={21} aria-hidden="true" />
      </button>
      <div id={actionsId} className="draft-row__actions" data-actions-open={actionsOpen}>
        {draft.status === "archived" ? (
          <button type="button" className="button button--outline" onClick={() => changeStatus(draft.id, draft.oldStatus ?? "draft")}>Pulihkan</button>
        ) : (
          <>
            <Link className="button button--outline" href={preview}>Preview</Link>
            <Link className="button button--forest" href={editor}><SquarePen size={16} /> Edit</Link>
            <button type="button" className="icon-button" aria-label={`Arsipkan ${draft.partnerOne} dan ${draft.partnerTwo}`} onClick={() => changeStatus(draft.id, "archived")}>
              <Archive size={19} />
            </button>
          </>
        )}
      </div>
    </article>
  );
}

export function Dashboard() {
  const [drafts, update] = useDrafts();
  const [activeView, setActiveView] = useState("home");
  const [notice, setNotice] = useState("");
  const usable = drafts.filter((draft) => findTemplate(draft.template));
  const active = usable.filter((draft) => draft.status === "active");
  const pending = usable.filter((draft) => draft.status === "draft");
  const archived = usable.filter((draft) => draft.status === "archived");
  const displayed = activeView === "archive" ? archived : usable.filter((draft) => draft.status !== "archived");

  function changeStatus(id, status) {
    const ok = update((current) => current.map((draft) => draft.id === id
      ? { ...draft, status, oldStatus: draft.status }
      : draft));
    setNotice(ok ? (status === "archived" ? "Undangan dipindah ke arsip." : "Undangan berhasil dipulihkan.") : "Perubahan gagal disimpan di browser.");
  }

  return (
    <div className="workspace-shell">
      <aside className="workspace-nav">
        <Wordmark />
        <MobileNavigation path="/dashboard" icon={UserRound} />
        <nav className="workspace-tabs" aria-label="Dashboard">
          {views.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={activeView === id} onClick={() => { setActiveView(id); setNotice(""); }}>
              <Icon size={19} aria-hidden="true" />{label}
            </button>
          ))}
          <Link className="workspace-tabs__favorites" href="/template?favorit=1"><Heart size={19} aria-hidden="true" />Favorit</Link>
        </nav>
        <Link className="back-to-site" href="/">Lihat situs <ArrowUpRight size={15} /></Link>
      </aside>
      <main className="workspace-main">
        <header className="workspace-heading">
          <div>
            <p className="eyebrow">Dashboard demo</p>
            <h1 className="serif-heading">{activeView === "home" ? "Halo, Rizky!" : activeView === "archive" ? "Arsip" : "Undangan Saya"}</h1>
            {activeView === "home" && <p>Kelola undangan dan draf kalian di sini.</p>}
          </div>
          <Link className="button button--forest" href="/template"><Plus size={19} /> Buat Undangan Baru</Link>
        </header>
        {activeView === "home" && (
          <div className="workspace-stats">
            {[
              { icon: LayoutTemplate, count: active.length, label: "Undangan Aktif" },
              { icon: FileText, count: pending.length, label: "Draf" },
              { icon: Archive, count: archived.length, label: "Diarsipkan" },
            ].map(({ icon: Icon, count, label }) => (
              <div key={label}><Icon size={25} aria-hidden="true" /><strong>{count}</strong><span>{label}</span></div>
            ))}
          </div>
        )}
        <section className="workspace-list" aria-label={activeView === "archive" ? "Undangan diarsipkan" : "Daftar undangan"}>
          {activeView === "home" && <h2>Undangan Saya</h2>}
          <p className="notice" role="status">{notice}</p>
          {displayed.length > 0
            ? displayed.map((draft) => <DraftRow key={draft.id} draft={draft} changeStatus={changeStatus} />)
            : <p className="empty-state">{activeView === "archive" ? "Belum ada undangan di arsip." : "Belum ada undangan. Pilih template untuk memulai."}</p>}
        </section>
      </main>
    </div>
  );
}
