"use client";

// Supabase Auth in the browser (User Backend PRD §03/§17). Login, registration, OAuth and password reset talk to
// Supabase directly; the backend only receives the access token as "Authorization: Bearer ...".
import { createClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { authConfigured, supabaseKey, supabaseUrl } from "./config";

let client = null;
export function getSupabase() {
  if (!authConfigured) return null;
  client ??= createClient(supabaseUrl, supabaseKey, {
    auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}

// Session store shared by every component: "loading" until Supabase restored the session, then a session or null.
let snapshot = { status: "loading", session: null };
const listeners = new Set();
let started = false;

function publish(session) {
  snapshot = { status: session ? "signed-in" : "signed-out", session: session ?? null };
  for (const listener of listeners) listener();
}

function start() {
  if (started) return;
  started = true;
  const supabase = getSupabase();
  if (!supabase) {
    snapshot = { status: "unconfigured", session: null };
    return;
  }
  supabase.auth.getSession().then(({ data }) => publish(data.session), () => publish(null));
  supabase.auth.onAuthStateChange((_event, session) => publish(session));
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
