"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff, LockKeyhole, Mail, Phone, UserRound, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { authConfigured, supabaseKey, supabaseUrl } from "@/lib/config";
import { appOrigin, loadSupabase, safeNext, useSession } from "@/lib/supabase";
import { checkEmail, normalizePhone } from "@/lib/validation";

// Shown instead of private pages when nobody is signed in: the sign-in card itself, so the visitor stays on this page.
export function SignInRequired({ next }) {
  const { status } = useSession();
  const [mode, setMode] = useState("login");
  const target = next ?? (typeof window === "undefined" ? "/dashboard" : window.location.pathname + window.location.search);
  if (status === "loading") return <main className="shell text-page"><p role="status">Memeriksa sesi…</p></main>;
  if (status === "unconfigured") {
    return <main className="shell text-page"><h1 className="serif-heading">Login belum tersedia</h1><p>Layanan akun belum dikonfigurasi untuk situs ini.</p></main>;
  }
  return (
    <main className="shell auth-screen">
      <AuthPanel key={mode} mode={mode} next={target} onModeChange={setMode}
        intro={{ login: "Halaman ini hanya untuk pemilik akun. Masuk untuk melanjutkan.", register: "Buat akun untuk melanjutkan." }[mode]} />
    </main>
  );
}

// Signs out on the backend (revokes the refresh token) and locally. Local sign-out happens even if the API is down.
export async function signOut(scope = "local") {
  try {
    await apiFetch("auth/logout", { method: "POST", body: { scope } });
  } catch {
    // The local session is still discarded below.
  }
  await (await loadSupabase().catch(() => null))?.auth.signOut({ scope: "local" });
}

const authErrors = {
  invalid_credentials: "Email atau kata sandi salah.",
  email_not_confirmed: "Email belum diverifikasi. Buka tautan verifikasi di email Anda.",
  user_already_exists: "Email ini sudah terdaftar. Silakan masuk.",
  weak_password: "Kata sandi terlalu lemah. Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.",
  over_email_send_rate_limit: "Terlalu banyak permintaan email. Coba lagi beberapa menit lagi.",
  over_request_rate_limit: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.",
  same_password: "Kata sandi baru harus berbeda dari yang lama.",
};

function authMessage(error) {
  if (!error) return "";
  return authErrors[error.code] ?? (error.status >= 500 || !error.status ? "Layanan akun sedang gangguan. Coba lagi." : "Permintaan belum berhasil. Periksa data Anda.");
}

const copy = {
  login: { title: "Masuk ke akun Anda", action: "Masuk" },
  register: { title: "Buat akun baru", action: "Daftar" },
  forgot: { title: "Lupa kata sandi", action: "Kirim tautan reset", intro: "Kami akan mengirim tautan untuk mengatur ulang kata sandi." },
  reset: { title: "Atur kata sandi baru", action: "Simpan kata sandi", intro: "Masukkan kata sandi baru untuk akun Anda." },
};

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

// The sign-in / sign-up card. On its own page (/masuk, /daftar, …) the other mode is a link; inside the purchase dialog or a
// private page (onModeChange given) it switches in place. After signing in the visitor goes to `next`.
export function AuthPanel({ mode, next: target, onModeChange, intro, navigate = "replace" }) {
  const router = useRouter();
  const next = safeNext(target);
  const { status } = useSession();
  const [form, setForm] = useState({ email: "", password: "", fullName: "", phone: "" });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // A likely misspelt address (gmial.com) is shown once with a fix; pressing Daftar again keeps it as typed.
  const [suggestion, setSuggestion] = useState(null);
  const [acceptedEmail, setAcceptedEmail] = useState("");
  const text = copy[mode];
  const left = useRef(false);
  // Leaves once, whether the sign-in finished here or the session arrived from another tab.
  const go = useCallback((href) => {
    if (left.current) return;
    left.current = true;
    if (navigate === "push") router.push(href);
    else router.replace(href);
  }, [navigate, router]);

  useEffect(() => {
    if ((mode === "login" || mode === "register") && status === "signed-in") go(next);
  }, [mode, status, next, go]);

  function switchMode(other) {
    setErrors({});
    setNotice("");
    onModeChange(other);
  }

  function validate() {
    const found = {};
    const email = form.email.trim();
    let hint = null;
    if (mode !== "reset") {
      const check = checkEmail(email, { strict: mode === "register" });
      if (check.error) found.email = check.error;
      else if (check.suggestion && email !== acceptedEmail) {
        found.email = "Periksa ejaan email Anda. Jika sudah benar, tekan Daftar lagi.";
        hint = check.suggestion;
        setAcceptedEmail(email);
      }
    }
    if (mode !== "forgot" && form.password.length < 8) found.password = "Kata sandi minimal 8 karakter.";
    if (mode === "register" && !form.fullName.trim()) found.fullName = "Isi nama Anda.";
    if (mode === "register" && !normalizePhone(form.phone)) {
      found.phone = form.phone.trim() ? "Nomor HP tidak valid. Gunakan nomor Indonesia, contoh 0812-3456-7890." : "Isi nomor HP Anda.";
    }
    setSuggestion(hint);
    setErrors(found);
    return Object.keys(found).length === 0;
  }

  async function submit(event) {
    event.preventDefault();
    if (!authConfigured || busy || !validate()) return;
    setBusy(true);
    setNotice("");
    const email = form.email.trim();
    const callback = `${appOrigin()}/auth/callback?next=${encodeURIComponent(next)}`;
    try {
      const supabase = await loadSupabase();
      let result;
      if (mode === "login") result = await supabase.auth.signInWithPassword({ email, password: form.password });
      if (mode === "register") {
        result = await supabase.auth.signUp({
          email, password: form.password,
          options: { emailRedirectTo: callback, data: { full_name: form.fullName.trim(), phone_number: normalizePhone(form.phone) } },
        });
      }
      if (mode === "forgot") result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${appOrigin()}/auth/callback?next=/atur-sandi` });
      if (mode === "reset") result = await supabase.auth.updateUser({ password: form.password });
      if (result.error) {
        setNotice(authMessage(result.error));
        return;
      }
      if (mode === "login") go(next);
      if (mode === "register") {
        if (result.data.session) go(next);
        else setNotice("Akun dibuat. Buka email Anda dan klik tautan verifikasi untuk melanjutkan.");
      }
      // Same message whether or not the address exists, so the form does not reveal registered emails.
      if (mode === "forgot") setNotice("Jika email terdaftar, tautan reset sudah dikirim. Periksa kotak masuk Anda.");
      if (mode === "reset") {
        setNotice("Kata sandi diperbarui.");
        router.replace("/dashboard");
      }
    } catch {
      setNotice("Layanan akun tidak dapat dihubungi. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    if (!authConfigured || busy) return;
    setBusy(true);
    setNotice("");
    const loading = loadSupabase();
    // A provider that is not enabled in Supabase would leave the visitor on a raw JSON error page: ask first.
    const enabled = await fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseKey } })
      .then((response) => (response.ok ? response.json() : null)).then((settings) => settings?.external?.google ?? true, () => true);
    const supabase = await loading.catch(() => null);
    if (!supabase) {
      setNotice("Layanan akun tidak dapat dihubungi. Coba lagi.");
      setBusy(false);
      return;
    }
    if (!enabled) {
      setNotice(`${mode === "register" ? "Daftar" : "Masuk"} dengan Google belum tersedia. Gunakan email dan kata sandi untuk sementara.`);
      setBusy(false);
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google", options: { redirectTo: `${appOrigin()}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setNotice(authMessage(error));
      setBusy(false);
    }
  }

  const describedBy = (key) => [errors[key] && `${mode}-${key}-error`, key === "email" && suggestion && `${mode}-email-suggestion`].filter(Boolean).join(" ") || undefined;
  const input = (key, label, type, autoComplete, Icon, placeholder, inputMode) => (
    <label className="auth-field">
      <span>{label}</span>
      <span className="auth-field__control">
        <Icon size={18} aria-hidden="true" />
        <input type={key === "password" && showPassword ? "text" : type} value={form[key]} autoComplete={autoComplete} placeholder={placeholder}
          inputMode={inputMode} aria-invalid={Boolean(errors[key])} aria-describedby={describedBy(key)}
          onChange={(event) => {
            setForm({ ...form, [key]: event.target.value });
            if (key === "email") setSuggestion(null);
          }} />
        {key === "password" && (
          <button type="button" className="auth-field__toggle" onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} aria-pressed={showPassword}>
            {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        )}
      </span>
      {errors[key] && <span id={`${mode}-${key}-error`} className="field-error">{errors[key]}</span>}
    </label>
  );

  const other = mode === "login" ? "register" : "login";
  const otherHref = `${other === "login" ? "/masuk" : "/daftar"}?next=${encodeURIComponent(next)}`;
  const otherLabel = other === "login" ? "Masuk" : "Daftar";

  return (
    <form className="auth-panel" onSubmit={submit} noValidate>
      <h2 className="auth-panel__title">{text.title}</h2>
      {(intro ?? text.intro) && <p className="auth-panel__intro">{intro ?? text.intro}</p>}
      {mode === "register" && input("fullName", "Nama lengkap", "text", "name", UserRound, "Masukkan nama Anda")}
      {mode !== "reset" && input("email", "Alamat email", "email", "email", Mail, "Masukkan email Anda")}
      {suggestion && (
        <p id={`${mode}-email-suggestion`} className="auth-panel__suggest">
          Maksud Anda <strong>{suggestion}</strong>?{" "}
          <button type="button" onClick={() => {
            setForm({ ...form, email: suggestion });
            setSuggestion(null);
            setErrors({ ...errors, email: undefined });
          }}>Gunakan</button>
        </p>
      )}
      {mode === "register" && input("phone", "Nomor HP", "tel", "tel", Phone, "Contoh 0812-3456-7890", "tel")}
      {mode !== "forgot" && input("password", mode === "reset" ? "Kata sandi baru" : "Kata sandi", "password",
        mode === "login" ? "current-password" : "new-password", LockKeyhole, mode === "login" ? "Masukkan kata sandi" : "Minimal 8 karakter")}
      {mode === "login" && (onModeChange
        ? <button type="button" className="auth-panel__forgot" onClick={() => switchMode("forgot")}>Lupa kata sandi?</button>
        : <Link className="auth-panel__forgot" href="/lupa-sandi">Lupa kata sandi?</Link>)}
      {notice && <p className="auth-panel__notice" role="status">{notice}</p>}
      <button className="button button--forest auth-panel__submit" type="submit" disabled={busy}>{busy ? "Memproses…" : text.action}</button>
      {(mode === "login" || mode === "register") && <>
        <p className="auth-panel__divider"><span>atau</span></p>
        <button className="auth-panel__google" type="button" onClick={google} disabled={busy}><GoogleMark /> Lanjutkan dengan Google</button>
        <p className="auth-panel__switch">
          {mode === "login" ? "Belum punya akun? " : "Sudah punya akun? "}
          {onModeChange
            ? <button type="button" onClick={() => switchMode(other)}>{otherLabel}</button>
            : <Link href={otherHref}>{otherLabel}</Link>}
        </p>
      </>}
      {mode === "forgot" && onModeChange && (
        <p className="auth-panel__switch"><button type="button" onClick={() => switchMode("login")}>Kembali ke Masuk</button></p>
      )}
    </form>
  );
}

export function AuthForm({ mode }) {
  const next = safeNext(useSearchParams().get("next"));
  const { status } = useSession();
  if (!authConfigured) return <SignInRequired />;
  if (mode === "reset" && status === "signed-out") {
    return <main className="shell text-page auth-page"><h1 className="serif-heading">{copy.reset.title}</h1><p>Tautan reset sudah tidak berlaku. <Link href="/lupa-sandi">Minta tautan baru</Link>.</p></main>;
  }
  return <main className="shell auth-screen"><AuthPanel mode={mode} next={next} /></main>;
}

// Sign-in and sign-up intros; the forgot-password mode keeps its own.
const dialogIntros = {
  purchase: { login: "Masuk dulu untuk melanjutkan pembelian.", register: "Daftar dulu untuk melanjutkan pembelian." },
  account: { login: "Masuk untuk mengelola undangan, keranjang, dan pesanan Anda.", register: "Buat akun untuk mulai membuat undangan." },
};

// Sign in, sign up or reset the password in a popup, then continue to `next`. Opened by "Beli" (purpose "purchase")
// and, for guests, by every link to the account area (purpose "account", see LoginDialogHost). Rendered on <body> so
// the page's own typography does not reach it.
export function AuthDialog({ open, next, onClose, purpose = "purchase" }) {
  if (!open) return null;
  return createPortal(<AuthDialogBox next={next} onClose={onClose} purpose={purpose} />, document.body);
}

function AuthDialogBox({ next, onClose, purpose }) {
  const ref = useRef(null);
  const [mode, setMode] = useState("login");
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    // A close event from an earlier close() can arrive after the dialog was shown again (effects run twice in
    // development): only a dialog that is really closed reports back.
    <dialog ref={ref} className="auth-dialog" aria-label={copy[mode].title} onClose={(event) => { if (!event.currentTarget.open) onClose(); }}
      onClick={(event) => { if (event.target === ref.current) onClose(); }}>
      <AuthPanel key={mode} mode={mode} next={next} onModeChange={setMode} navigate="push"
        intro={dialogIntros[purpose][mode]} />
      {/* After the form, so opening the dialog focuses the first field rather than this button. */}
      <button type="button" className="auth-dialog__close" onClick={onClose} aria-label="Tutup"><X size={20} aria-hidden="true" /></button>
    </dialog>
  );
}

// OAuth, email verification and password recovery all land here. supabase-js exchanges the PKCE code itself.
export function AuthCallback() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const failure = params.get("error_description");
  const { status } = useSession();

  useEffect(() => {
    if (status === "signed-in") router.replace(next);
  }, [status, next, router]);

  if (failure || status === "signed-out") {
    return (
      <main className="shell text-page auth-page">
        <h1 className="serif-heading">Tautan tidak berlaku</h1>
        <p>Tautan login atau verifikasi sudah kedaluwarsa atau pernah dipakai.</p>
        <Link className="button button--forest" href={`/masuk?next=${encodeURIComponent(next)}`}>Masuk</Link>
      </main>
    );
  }
  return <main className="shell text-page"><p role="status">Menyelesaikan login…</p></main>;
}

// One popup for the whole site: links to account pages call openLogin(next) for guests instead of leaving the page.
const loginEvent = "temuaku:login";

export function openLogin(next) {
  window.dispatchEvent(new CustomEvent(loginEvent, { detail: { next } }));
}

// Click handler for a link to an account page: guests get the login popup, everyone else follows the link. Modified
// clicks (new tab, new window) keep the browser's own behaviour.
export function guestLinkClick(event, status, next) {
  if (status !== "signed-out" || event.defaultPrevented || event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  event.preventDefault();
  openLogin(next);
  return true;
}

export function LoginDialogHost() {
  return <Suspense fallback={null}><LoginDialogOnPath /></Suspense>;
}

function LoginDialogOnPath() {
  const path = usePathname();
  const { status } = useSession();
  const [request, setRequest] = useState(null);
  useEffect(() => {
    function show(event) {
      setRequest({ next: event.detail?.next || "/dashboard", path: window.location.pathname });
    }
    window.addEventListener(loginEvent, show);
    return () => window.removeEventListener(loginEvent, show);
  }, []);
  // Closes by itself once signed in (AuthPanel then goes to `next`) or when the visitor leaves the page.
  const open = Boolean(request) && status !== "signed-in" && request.path === path;
  return <AuthDialog open={open} next={request?.next} purpose="account" onClose={() => setRequest(null)} />;
}
