"use client";

// Supabase Auth in the browser (User Backend PRD §03/§17). Login, registration, OAuth and password reset talk to
// Supabase directly; the backend only receives the access token as "Authorization: Bearer ...".
//
// supabase-js (~72 KB compressed) is not part of any page's initial JavaScript (Performance PRD v2.0 §11.1, P3): it
// is imported on demand. A visitor with no stored session, no auth redirect in the URL and no sign-in in progress is
// signed out without downloading it; a stored session, the /auth callback, a sign-in in another tab or any auth
// action loads it.
import { useSyncExternalStore } from "react";
import { authConfigured, supabaseKey, supabaseUrl } from "./config";

// supabase-js's own default key, named explicitly so the check below and the client always agree.
const storageKey = authConfigured ? `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token` : "";

let clientPromise = null;

// The Supabase client, loaded once. Resolves null when auth is not configured.
export function loadSupabase() {
  if (!authConfigured) return Promise.resolve(null);
  clientPromise ??= import("@supabase/supabase-js").then(({ createClient }) => {
    const client = createClient(supabaseUrl, supabaseKey, {
      auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey },
    });
    client.auth.onAuthStateChange((_event, session) => publish(session));
    return client;
  }).catch((error) => {
    clientPromise = null;
    throw error;
  });
  return clientPromise;
}

// Whether this page needs the client to know the session: a stored session or PKCE verifier, or an auth redirect.
function sessionMayExist() {
  try {
    if (window.location.pathname.startsWith("/auth/")) return true;
    if (/[?&#](code|access_token|error_description)=/.test(window.location.search + window.location.hash)) return true;
    for (let index = 0; index < window.localStorage.length; index += 1) {
      if (window.localStorage.key(index)?.startsWith(storageKey)) return true;
    }
    return false;
  } catch {
    return true;
  }
}

// Access token for API calls, without loading the client for a visitor who is certainly signed out.
export async function currentAccessToken() {
  if (!authConfigured || (!clientPromise && !sessionMayExist())) return null;
  const client = await loadSupabase();
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? null;
}

// Session store shared by every component: "loading" until the session is known, then a session or null.
let snapshot = { status: "loading", session: null };
const listeners = new Set();
let started = false;

function publish(session) {
  snapshot = { status: session ? "signed-in" : "signed-out", session: session ?? null };
  for (const listener of listeners) listener();
}

function restore() {
  loadSupabase()
    .then((client) => client.auth.getSession())
    .then(({ data }) => publish(data.session), () => publish(null));
}

function start() {
  if (started) return;
  started = true;
  if (!authConfigured) {
    snapshot = { status: "unconfigured", session: null };
    return;
  }
  // A sign-in or sign-out in another tab writes the stored session: load the client then (it follows from there on).
  window.addEventListener("storage", (event) => {
    if (event.key?.startsWith(storageKey) && !clientPromise) restore();
  });
  if (sessionMayExist()) restore();
  else publish(null);
}

function subscribe(listener) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const serverSnapshot = { status: "loading", session: null };

export function useSession() {
  return useSyncExternalStore(subscribe, () => snapshot, () => serverSnapshot);
}

export function appOrigin() {
  return typeof window === "undefined" ? "" : window.location.origin;
}

// Only same-site relative paths are accepted as a "next" target after login.
export function safeNext(value, fallback = "/dashboard") {
  return typeof value === "string" && /^\/(?!\/)[^\s\\]*$/.test(value) ? value : fallback;
}
