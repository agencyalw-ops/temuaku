"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Archive, ArrowUpRight, Ellipsis, Eye, FileText, Heart, House, LayoutTemplate, Plus, Receipt, RotateCcw, ShoppingBag, SquarePen, Trash2, UserRound } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { apiFetch, errorMessage, useApi } from "@/lib/api";
import { useCartCount } from "@/lib/cart";
import { formatDateTime, formatPrice, motifFor } from "@/lib/templates";
import { useSession } from "@/lib/supabase";
import { formatPhone, normalizePhone } from "@/lib/validation";
import { SignInRequired, signOut } from "./account";
import { CartView } from "./cart-page";
import { VerificationNotice } from "./checkout";
import { InvitationCard } from "./invitation-card";
import { orderStatusLabels, refundStatusLabels, StatusBadge } from "./order-detail";
import { ShareButton } from "./share-button";
import { MobileNavigation, Wordmark } from "./site-navigation";
import { ListSkeleton } from "./skeletons";

const views = [
  { id: "home", label: "Beranda", icon: House },
  { id: "invitations", label: "Undangan Saya", icon: LayoutTemplate },
  { id: "cart", label: "Keranjang", icon: ShoppingBag },
  { id: "trash", label: "Sampah", icon: Trash2 },
  { id: "orders", label: "Pesanan", icon: Receipt },
  { id: "profile", label: "Profil", icon: UserRound },
];

const stateLabels = {
  DRAFT: "Draf", PUBLISHED: "Terbit", UNPUBLISHED: "Tidak terbit", EXPIRED: "Kedaluwarsa", ACTIVATION_EXPIRED: "Batas aktivasi lewat",
  TRASHED: "Di Sampah", REFUNDED: "Direfund", PURGED: "Dihapus",
};
const filters = [
  { id: "all", label: "Semua" },
  { id: "cart", label: "Keranjang" },
  { id: "terbit", label: "Terbit", states: ["PUBLISHED"], count: (counts) => counts.PUBLISHED ?? 0 },
  { id: "draf", label: "Belum terbit", states: ["DRAFT", "UNPUBLISHED"], count: (counts) => (counts.DRAFT ?? 0) + (counts.UNPUBLISHED ?? 0) },
  { id: "trash", label: "Sampah", count: (counts) => counts.TRASHED ?? 0 },
];
const stateBadge = { PUBLISHED: "active", DRAFT: "draft", UNPUBLISHED: "draft" };

function countdownText(invitation) {
  if (invitation.state === "TRASHED" && invitation.purgeAt) return `Dihapus permanen ${formatDateTime(invitation.purgeAt)}`;
  if (!invitation.countdown) return invitation.expiredAt ? `Berakhir ${formatDateTime(invitation.expiredAt)}` : "";
  const days = Math.floor(invitation.countdown.remainingSeconds / 86400);
  const left = days >= 1 ? `${days} hari lagi` : "kurang dari 1 hari";
  return invitation.countdown.kind === "ACTIVATION"
    ? `Terbitkan sebelum ${formatDateTime(invitation.countdown.until)} (${left})`
    : `Aktif hingga ${formatDateTime(invitation.countdown.until)} (${left})`;
}

// Reasons for the actions a customer is most likely looking for, straight from the backend.
function blockedReasons(actions) {
  return ["publish", "extend"].map((name) => actions[name]).filter((action) => !action.allowed && action.reason !== "ALREADY_PUBLISHED" && action.message)
    .map((action) => action.message).filter((message, index, all) => all.indexOf(message) === index).slice(0, 1);
}

function InvitationRow({ invitation, run, busy }) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsId = useId();
  const { actions } = invitation;
  const art = { name: invitation.template.name, motif: motifFor(invitation.template.name), couple: invitation.title.split(" & ") };
  const hints = blockedReasons(actions);

  return (
    <article className="draft-row">
      <div className="draft-thumbnail" aria-hidden="true"><InvitationCard template={art} /></div>
      <div className="draft-row__copy">
        <h3>{invitation.title}</h3>
        <p>{invitation.template.name} · {invitation.bundle.name} <span className={`status-badge status-badge--${stateBadge[invitation.state] ?? "muted"}`}>{stateLabels[invitation.state] ?? invitation.state}</span></p>
        {countdownText(invitation) && <p>{countdownText(invitation)}</p>}
        {invitation.refund && <p>Refund: {refundStatusLabels[invitation.refund.status] ?? invitation.refund.status}</p>}
        {hints.map((hint) => <p key={hint} className="field-hint">{hint}</p>)}
      </div>
      {/* Phones: Edit is the one action shown on the row; the others stay behind the menu button. */}
      <div className="draft-row__quick">
        {actions.edit.allowed && !actions.restore.allowed && (
          <Link className="button button--forest draft-row__edit" href={`/editor/${invitation.id}`}><SquarePen size={15} aria-hidden="true" /> Edit</Link>
        )}
        <button type="button" className="icon-button draft-row__trigger" aria-label={`Aksi lain untuk ${invitation.title}`} aria-expanded={actionsOpen}
          aria-controls={actionsId} onClick={() => setActionsOpen(!actionsOpen)}>
          <Ellipsis size={21} aria-hidden="true" />
        </button>
      </div>
      <div id={actionsId} className="draft-row__actions" data-actions-open={actionsOpen}>
        {actions.restore.allowed ? (
          <button type="button" className="button button--outline" disabled={busy} onClick={() => run(invitation, "restore")}><RotateCcw size={16} /> Pulihkan</button>
        ) : <>
          {actions.preview.allowed && <Link className="button button--outline" href={`/undangan/${invitation.id}/preview`}><Eye size={16} /> Preview</Link>}
          {actions.edit.allowed && <Link className="button button--forest draft-row__menu-edit" href={`/editor/${invitation.id}`}><SquarePen size={16} /> Edit</Link>}
          {invitation.publicUrl && <ShareButton title={`Undangan ${invitation.title}`} href={invitation.publicUrl} />}
          {actions.unpublish.allowed && <button type="button" className="button button--outline" disabled={busy} onClick={() => run(invitation, "unpublish")}>Tarik terbit</button>}
          {actions.extend.allowed && <Link className="button button--outline" href={`/undangan/${invitation.id}/perpanjang`}>Perpanjang</Link>}
          {actions.refund.allowed && <Link className="button button--outline" href={`/pesanan/${invitation.order.id}#refund`}>Refund</Link>}
          {actions.trash.allowed && (
            <button type="button" className="icon-button" aria-label={`Pindahkan ${invitation.title} ke Sampah`} disabled={busy} onClick={() => run(invitation, "trash")}>
              <Archive size={19} />
            </button>
          )}
        </>}
      </div>
    </article>
  );
}

function OrdersView() {
  const [pageNumber, setPageNumber] = useState(1);
  const orders = useApi(`orders?page=${pageNumber}&limit=20`);
  const refunds = useApi("refunds?limit=20");
  const pages = orders.meta ? Math.max(1, Math.ceil(orders.meta.total / orders.meta.limit)) : 1;
  return (
    <>
      <section className="workspace-list" aria-label="Riwayat pesanan">
        <h2>Riwayat Pembelian</h2>
        <p className="field-hint">Berisi pembelian yang sudah dibayar. Pembayaran yang belum selesai atau gagal ada di <Link href="/dashboard?view=cart">Keranjang</Link>.</p>
        {orders.error && <p className="field-error">{errorMessage(orders.error)} <button type="button" className="text-link" onClick={orders.reload}>Coba lagi</button></p>}
        {orders.loading && !orders.data && <ListSkeleton label="Memuat pesanan…" media={false} />}
        {orders.data?.length === 0 && <p className="empty-state">Belum ada pembelian.</p>}
        {orders.data?.map((order) => (
          <Link key={order.id} className="draft-row history-row" href={`/pesanan/${order.id}`}>
            <div className="draft-row__copy">
              <h3>{order.templateName}{order.type === "EXTENSION" && " · perpanjangan"}</h3>
              <p>{order.reference} · {formatDateTime(order.createdAt)} <StatusBadge status={order.status} labels={orderStatusLabels} /></p>
            </div>
            <strong>{formatPrice(order.amount)}</strong>
          </Link>
        ))}
        {pages > 1 && (
          <nav className="catalog-pagination" aria-label="Halaman pesanan">
            <button type="button" className="button button--outline" disabled={pageNumber <= 1} onClick={() => setPageNumber(pageNumber - 1)}>Sebelumnya</button>
            <button type="button" className="button button--outline" disabled={pageNumber >= pages} onClick={() => setPageNumber(pageNumber + 1)}>Berikutnya</button>
          </nav>
        )}
      </section>
      <section className="workspace-list" aria-label="Riwayat refund">
        <h2>Refund</h2>
        {refunds.error && <p className="field-error">{errorMessage(refunds.error)}</p>}
        {refunds.data?.length === 0 && <p className="empty-state">Belum ada permintaan refund.</p>}
        {refunds.data?.map((refund) => (
          <Link key={refund.id} className="draft-row history-row" href={`/refund/${refund.id}`}>
            <div className="draft-row__copy">
              <h3>{refund.templateName}</h3>
              <p>{refund.orderReference} · {formatDateTime(refund.createdAt)} <StatusBadge status={refund.status} labels={refundStatusLabels} /></p>
            </div>
            <strong>{formatPrice(refund.approvedAmount ?? refund.requestedAmount)}</strong>
          </Link>
        ))}
      </section>
    </>
  );
}

function ProfileView() {
  const router = useRouter();
  const { session } = useSession();
  const { data: profile, error, loading, reload, setData } = useApi("profile");
  const [name, setName] = useState(null);
  const [phone, setPhone] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(work, success) {
    setBusy(true);
    setNotice("");
    try {
      await work();
      setNotice(success);
    } catch (caught) {
      setNotice(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  if (error) return <p className="field-error">{errorMessage(error)} <button type="button" className="text-link" onClick={reload}>Coba lagi</button></p>;
  if (loading && !profile) return <ListSkeleton label="Memuat profil…" rows={1} media={false} />;
  if (!profile) return null;
  const fullName = name ?? profile.fullName ?? "";
  const phoneText = phone ?? formatPhone(profile.phone);

  return (
    <section className="workspace-list" aria-label="Profil">
      <form className="editor-panel editor-fields" onSubmit={(event) => {
        event.preventDefault();
        if (!fullName.trim()) { setNotice("Nama tidak boleh kosong."); return; }
        const normalized = phoneText.trim() ? normalizePhone(phoneText) : null;
        if (phoneText.trim() && !normalized) { setNotice("Nomor HP tidak valid. Gunakan nomor Indonesia, contoh 0812-3456-7890."); return; }
        act(async () => {
          const { data } = await apiFetch("profile", { method: "PATCH", body: { fullName: fullName.trim(), ...(phone !== null && { phone: normalized }) } });
          setData(data);
          setName(null);
          setPhone(null);
        }, "Profil disimpan.");
      }}>
        <h2>Profil</h2>
        <label className="editor-field">Nama<input value={fullName} maxLength={120} onChange={(event) => setName(event.target.value)} /></label>
        <label className="editor-field">Nomor HP
          <input type="tel" inputMode="tel" autoComplete="tel" value={phoneText} maxLength={20} placeholder="Contoh 0812-3456-7890"
            onChange={(event) => setPhone(event.target.value)} />
        </label>
        <p>Email: {profile.email} {profile.emailVerified ? <span className="status-badge status-badge--active">Terverifikasi</span> : <span className="status-badge status-badge--draft">Belum diverifikasi</span>}</p>
        {!profile.emailVerified && <VerificationNotice email={session?.user?.email} />}
        {profile.provider === "email" && <p className="field-hint"><Link href="/atur-sandi">Ubah kata sandi</Link></p>}
        <p className="notice" role="status">{notice}</p>
        <button type="submit" className="button button--forest" disabled={busy}>Simpan</button>
      </form>
      <div className="editor-panel editor-fields">
        <h2>Sesi</h2>
        <div className="detail-actions">
          <button type="button" className="button button--outline" disabled={busy} onClick={async () => { await signOut("local"); router.replace("/"); }}>Keluar</button>
          <button type="button" className="button button--outline" disabled={busy} onClick={async () => { await signOut("global"); router.replace("/"); }}>Keluar dari semua perangkat</button>
        </div>
      </div>
      <div className="editor-panel editor-fields">
        <h2>Hapus akun</h2>
        {profile.deletionRequest ? <>
          <p>Permintaan penghapusan akun diajukan {formatDateTime(profile.deletionRequest.createdAt)} dan sedang menunggu peninjauan admin.</p>
          <button type="button" className="button button--outline" disabled={busy}
            onClick={() => act(async () => { await apiFetch("account/deletion", { method: "DELETE" }); reload(); }, "Permintaan dibatalkan.")}>Batalkan permintaan</button>
        </> : <>
          <p className="field-hint">Permintaan ditinjau admin. Riwayat transaksi tetap disimpan sesuai kewajiban hukum; tidak ada data yang dihapus otomatis.</p>
          <button type="button" className="button button--outline" disabled={busy} onClick={() => {
            if (window.confirm("Ajukan permintaan penghapusan akun?")) act(async () => { await apiFetch("account/deletion", { method: "POST", body: { confirm: true } }); reload(); }, "Permintaan diajukan.");
          }}>Ajukan penghapusan akun</button>
        </>}
      </div>
    </section>
  );
}

const confirmations = {
  trash: "Pindahkan undangan ke Sampah? Undangan berhenti tampil untuk tamu dan dapat dipulihkan sebelum jadwal hapus permanen.",
  unpublish: "Tarik undangan dari publik? Masa aktif tetap berjalan.",
};
const successes = { trash: "Undangan dipindah ke Sampah.", restore: "Undangan dipulihkan (belum terbit).", unpublish: "Undangan tidak lagi tampil untuk tamu." };

export function Dashboard() {
  const router = useRouter();
  const params = useSearchParams();
  const { status } = useSession();
  // The view lives in the URL (?view=…), so the mobile bottom bar and links can open any of them.
  const activeView = views.some(({ id }) => id === params.get("view")) ? params.get("view") : "home";
  const setActiveView = (view) => router.push(view === "home" ? "/dashboard" : `/dashboard?view=${view}`, { scroll: false });
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, error, loading, reload } = useApi("dashboard");
  const cartCount = useCartCount("dashboard");
  const filterBar = useRef(null);
  const returningOrder = params.get("order");

  // Midtrans returns here (finish URL); the order page asks the backend for the confirmed status.
  useEffect(() => {
    if (returningOrder && /^[0-9a-f-]{36}$/i.test(returningOrder)) router.replace(`/pesanan/${returningOrder}`);
  }, [returningOrder, router]);

  // Phones: the filter chips scroll sideways; bring the current one (e.g. Keranjang, the last) into view.
  const filterKey = `${params.get("view")}:${params.get("filter")}`;
  useEffect(() => {
    const bar = filterBar.current;
    const chip = bar?.querySelector('[aria-current="page"]');
    if (!chip || bar.scrollWidth <= bar.clientWidth) return;
    const offset = chip.getBoundingClientRect().left - bar.getBoundingClientRect().left;
    bar.scrollLeft += offset - (bar.clientWidth - chip.offsetWidth) / 2;
  }, [filterKey, status]);

  if (status !== "signed-in" && status !== "loading") return <SignInRequired next={activeView === "home" ? "/dashboard" : `/dashboard?view=${activeView}`} />;

  async function run(invitation, action) {
    if (confirmations[action] && !window.confirm(confirmations[action])) return;
    setBusy(true);
    setNotice("");
    try {
      await apiFetch(`invitations/${invitation.id}/${action}`, { method: "POST", body: { revision: invitation.revision, ...(action === "trash" && { confirm: true }) } });
      setNotice(successes[action]);
    } catch (caught) {
      setNotice(caught.code === "STALE_REVISION" ? "Undangan berubah di tempat lain. Data sudah dimuat ulang, silakan coba lagi." : errorMessage(caught));
    } finally {
      setBusy(false);
      reload();
    }
  }

  const invitations = data?.invitations ?? [];
  const counts = data?.counts ?? {};
  // Phones show the invitation views as filters (Semua / Terbit / Belum terbit / Sampah) instead of the dashboard tabs.
  const filter = activeView === "invitations" && filters.some(({ id }) => id === params.get("filter")) ? params.get("filter") : "all";
  const displayed = activeView === "trash" ? invitations.filter((item) => item.state === "TRASHED")
    : invitations.filter((item) => item.state !== "TRASHED" && (filters.find(({ id }) => id === filter)?.states?.includes(item.state) ?? true));
  const shown = activeView === "home" ? displayed.slice(0, 5) : displayed;
  const name = data?.profile.fullName?.split(" ")[0];
  const titles = { home: name ? `Halo, ${name}!` : "Halo!", invitations: "Undangan Saya", cart: "Keranjang", trash: "Sampah", orders: "Pesanan", profile: "Akun" };

  return (
    <div className="workspace-shell">
      <aside className="workspace-nav">
        <Wordmark />
        <MobileNavigation path="/dashboard" icon={UserRound} />
        <nav className="workspace-tabs" aria-label="Dashboard">
          {views.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={activeView === id} onClick={() => { setActiveView(id); setNotice(""); }}>
              <Icon size={19} aria-hidden="true" />{label}
              {id === "cart" && cartCount > 0 && <span className="workspace-tabs__count" aria-label={`${cartCount} item`}>{cartCount}</span>}
            </button>
          ))}
          <Link className="workspace-tabs__favorites" href="/template?favorit=1"><Heart size={19} aria-hidden="true" />Favorit</Link>
        </nav>
        <Link className="back-to-site" href="/">Lihat situs <ArrowUpRight size={15} /></Link>
      </aside>
      <main className="workspace-main">
        <header className="workspace-heading">
          <div>
            <p className="eyebrow">Dashboard</p>
            <h1 className="serif-heading">{titles[activeView]}</h1>
            {activeView === "home" && <p>Kelola undangan, pesanan, dan pembayaran kalian di sini.</p>}
            {activeView === "trash" && <p>Undangan di Sampah dapat dipulihkan sampai jadwal hapus permanen.</p>}
          </div>
          <Link className="button button--forest" href="/template"><Plus size={19} /> Buat Undangan Baru</Link>
        </header>
        {error && <p className="field-error" role="alert">{errorMessage(error)} <button type="button" className="text-link" onClick={reload}>Coba lagi</button></p>}
        {activeView === "home" && data && <>
          {!data.profile.emailVerified && <VerificationNotice email={data.profile.email} />}
          <div className="workspace-stats">
            {[
              { icon: LayoutTemplate, count: counts.PUBLISHED ?? 0, label: "Undangan Terbit" },
              { icon: FileText, count: (counts.DRAFT ?? 0) + (counts.UNPUBLISHED ?? 0), label: "Belum Terbit" },
              { icon: Trash2, count: counts.TRASHED ?? 0, label: "Di Sampah" },
            ].map(({ icon: Icon, count, label }) => (
              <div key={label}><Icon size={25} aria-hidden="true" /><strong>{count}</strong><span>{label}</span></div>
            ))}
          </div>
          {data.pendingOrders.length > 0 && (
            <section className="workspace-list" aria-label="Menunggu pembayaran">
              <h2>Menunggu Pembayaran</h2>
              <p className="field-hint">Lanjutkan atau batalkan pembayaran dari <Link href="/dashboard?view=cart">Keranjang</Link>.</p>
              {data.pendingOrders.map((order) => (
                <Link key={order.id} className="draft-row history-row" href={`/pesanan/${order.id}`}>
                  <div className="draft-row__copy"><h3>{order.templateName}</h3><p>{order.reference} · <StatusBadge status={order.status} labels={orderStatusLabels} /></p></div>
                  <strong>{formatPrice(order.amount)}</strong>
                </Link>
              ))}
            </section>
          )}
        </>}
        {["home", "invitations", "cart", "trash"].includes(activeView) && (
          <nav className="invitation-filters" aria-label="Filter undangan" ref={filterBar}>
            {filters.map(({ id, label, count }) => {
              const own = id === "trash" || id === "cart";
              const current = own ? activeView === id : !["trash", "cart"].includes(activeView) && filter === id;
              const href = own ? `/dashboard?view=${id}` : id === "all" ? "/dashboard?view=invitations" : `/dashboard?view=invitations&filter=${id}`;
              const total = id === "cart" ? cartCount ?? undefined : count?.(counts);
              return (
                <Link key={id} href={href} scroll={false} replace aria-current={current ? "page" : undefined} onClick={() => setNotice("")}>
                  {label}{data && total !== undefined && (
                    <span className={`invitation-filters__count${id === "cart" && total > 0 ? " invitation-filters__count--alert" : ""}`}>{total}</span>
                  )}
                </Link>
              );
            })}
          </nav>
        )}
        {["home", "invitations", "trash"].includes(activeView) && (
          <section className="workspace-list" aria-label={activeView === "trash" ? "Undangan di Sampah" : "Daftar undangan"}>
            {activeView === "home" && <h2>Undangan Saya</h2>}
            <p className="notice" role="status">{notice}</p>
            {loading && !data && <ListSkeleton label="Memuat undangan…" />}
            {data && (shown.length > 0
              ? shown.map((invitation) => <InvitationRow key={invitation.id} invitation={invitation} run={run} busy={busy} />)
              : <p className="empty-state">{activeView === "trash" ? "Sampah kosong." : "Belum ada undangan. Pilih template dan selesaikan pembayaran untuk memulai."}</p>)}
            {activeView === "home" && displayed.length > shown.length && (
              <button type="button" className="text-link" onClick={() => setActiveView("invitations")}>Lihat semua undangan</button>
            )}
          </section>
        )}
        {activeView === "cart" && <CartView />}
        {activeView === "orders" && <OrdersView />}
        {activeView === "profile" && <ProfileView />}
      </main>
    </div>
  );
}
