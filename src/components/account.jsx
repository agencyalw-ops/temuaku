"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { supabaseKey, supabaseUrl } from "@/lib/config";
import { appOrigin, getSupabase, safeNext, useSession } from "@/lib/supabase";

// Shown instead of private pages when nobody is signed in.
export function SignInRequired({ next }) {
  const { status } = useSession();
  const target = next ?? (typeof window === "undefined" ? "/dashboard" : window.location.pathname + window.location.search);
  if (status === "loading") return <main className="shell text-page"><p role="status">Memeriksa sesi…</p></main>;
  if (status === "unconfigured") {
    return <main className="shell text-page"><h1 className="serif-heading">Login belum tersedia</h1><p>Layanan akun belum dikonfigurasi untuk situs ini.</p></main>;
  }
  return (
    <main className="shell text-page auth-page">
      <h1 className="serif-heading">Masuk dulu</h1>
      <p>Halaman ini hanya untuk pemilik akun. Masuk atau daftar untuk melanjutkan.</p>
      <div className="detail-actions">
        <Link className="button button--forest" href={`/masuk?next=${encodeURIComponent(safeNext(target))}`}>Masuk</Link>
        <Link className="button button--outline" href={`/daftar?next=${encodeURIComponent(safeNext(target))}`}>Daftar</Link>
      </div>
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
  await getSupabase()?.auth.signOut({ scope: "local" });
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
  login: { title: "Masuk", action: "Masuk", intro: "Masuk untuk mengelola undangan dan pesanan Anda." },
  register: { title: "Daftar", action: "Buat akun", intro: "Buat akun untuk membeli template dan menyunting undangan." },
  forgot: { title: "Lupa kata sandi", action: "Kirim tautan reset", intro: "Kami akan mengirim tautan untuk mengatur ulang kata sandi." },
  reset: { title: "Atur kata sandi baru", action: "Simpan kata sandi", intro: "Masukkan kata sandi baru untuk akun Anda." },
};

export function AuthForm({ mode }) {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { status } = useSession();
  const [form, setForm] = useState({ email: "", password: "", fullName: "" });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const text = copy[mode];
  const supabase = getSupabase();

  useEffect(() => {
    if ((mode === "login" || mode === "register") && status === "signed-in") router.replace(next);
  }, [mode, status, next, router]);

  function validate() {
    const found = {};
    if (mode !== "reset" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) found.email = "Masukkan alamat email yang valid.";
    if (mode !== "forgot" && form.password.length < 8) found.password = "Kata sandi minimal 8 karakter.";
    if (mode === "register" && !form.fullName.trim()) found.fullName = "Isi nama Anda.";
    setErrors(found);
    return Object.keys(found).length === 0;
  }

  async function submit(event) {
    event.preventDefault();
    if (!supabase || busy || !validate()) return;
    setBusy(true);
    setNotice("");
    const email = form.email.trim();
    const callback = `${appOrigin()}/auth/callback?next=${encodeURIComponent(next)}`;
    try {
      let result;
      if (mode === "login") result = await supabase.auth.signInWithPassword({ email, password: form.password });
      if (mode === "register") {
        result = await supabase.auth.signUp({ email, password: form.password, options: { emailRedirectTo: callback, data: { full_name: form.fullName.trim() } } });
      }
      if (mode === "forgot") result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${appOrigin()}/auth/callback?next=/atur-sandi` });
      if (mode === "reset") result = await supabase.auth.updateUser({ password: form.password });
      if (result.error) {
        setNotice(authMessage(result.error));
        return;
      }
      if (mode === "login") router.replace(next);
      if (mode === "register") {
        if (result.data.session) router.replace(next);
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
    if (!supabase || busy) return;
    setBusy(true);
    setNotice("");
    // A provider that is not enabled in Supabase would leave the visitor on a raw JSON error page: ask first.
    const enabled = await fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseKey } })
      .then((response) => (response.ok ? response.json() : null)).then((settings) => settings?.external?.google ?? true, () => true);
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

  if (!supabase) return <SignInRequired />;
  if (mode === "reset" && status === "signed-out") {
    return <main className="shell text-page auth-page"><h1 className="serif-heading">{text.title}</h1><p>Tautan reset sudah tidak berlaku. <Link href="/lupa-sandi">Minta tautan baru</Link>.</p></main>;
  }

  const input = (key, label, type, autoComplete) => (
    <label className="editor-field">
      {label}
      <input type={type} value={form[key]} autoComplete={autoComplete} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `${key}-error` : undefined}
        onChange={(event) => setForm({ ...form, [key]: event.target.value })} />
      {errors[key] && <span id={`${key}-error`} className="field-error">{errors[key]}</span>}
    </label>
  );

  return (
    <main className="shell text-page auth-page">
      <h1 className="serif-heading">{text.title}</h1>
      <p>{text.intro}</p>
      <form className="auth-card editor-fields" onSubmit={submit} noValidate>
        {mode === "register" && input("fullName", "Nama lengkap", "text", "name")}
        {mode !== "reset" && input("email", "Email", "email", "email")}
        {mode !== "forgot" && input("password", mode === "reset" ? "Kata sandi baru" : "Kata sandi", "password", mode === "login" ? "current-password" : "new-password")}
        <p className="notice" role="status">{notice}</p>
        <button className="button button--forest" type="submit" disabled={busy}>{busy ? "Memproses…" : text.action}</button>
        {(mode === "login" || mode === "register") && <>
          <button className="button button--outline" type="button" onClick={google} disabled={busy}>{mode === "register" ? "Daftar dengan Google" : "Masuk dengan Google"}</button>
          <p className="field-hint">
            {mode === "login"
              ? <>Belum punya akun? <Link href={`/daftar?next=${encodeURIComponent(next)}`}>Daftar</Link> · <Link href="/lupa-sandi">Lupa kata sandi?</Link></>
              : <>Sudah punya akun? <Link href={`/masuk?next=${encodeURIComponent(next)}`}>Masuk</Link></>}
          </p>
        </>}
      </form>
    </main>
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
