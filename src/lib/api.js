"use client";

// Customer API client (User Backend PRD §14/§17). Every call sends the current Supabase access token. Errors keep the
// server's code, safe message and field map so forms can show them next to the right input.
import { useCallback, useEffect, useState } from "react";
import { apiUrl } from "./config";
import { getSupabase, useSession } from "./supabase";

export class ApiError extends Error {
  constructor(status, code, message, fields, requestId) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields ?? null;
    this.requestId = requestId ?? null;
  }
}

// One key per user intent (one click on "Bayar"); reuse it when retrying the same intent.
export function newIdempotencyKey(prefix = "web") {
  return `${prefix}-${crypto.randomUUID()}`;
}

async function accessToken() {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function apiFetch(path, { method = "GET", body, idempotencyKey, signal } = {}) {
  if (!apiUrl) throw new ApiError(0, "NOT_CONFIGURED", "Layanan belum dikonfigurasi.");
  const token = await accessToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Silakan masuk terlebih dahulu.");
  const headers = { Authorization: "Bearer " + token, Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  let response;
  try {
    response = await fetch(apiUrl + "/api/user/" + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ApiError(0, "NETWORK", "Koneksi ke server gagal. Periksa internet Anda lalu coba lagi.");
  }
  if (response.status === 204) return { data: null };
  let json = null;
  try {
    json = await response.json();
  } catch {
    // Non-JSON error page (proxy, outage).
  }
  if (!response.ok) {
    const error = json?.error;
    throw new ApiError(response.status, error?.code ?? "UNAVAILABLE", error?.message ?? "Layanan sedang tidak tersedia. Coba lagi sebentar.",
      error?.fields, response.headers.get("X-Request-Id"));
  }
  return json ?? { data: null };
}

export function errorMessage(error) {
  if (!error) return "";
  if (error instanceof ApiError) return error.message + (error.requestId && error.status >= 500 ? ` (ID: ${error.requestId})` : "");
  return "Terjadi kesalahan. Coba lagi.";
}

// Loads an API resource for the signed-in user. Returns { data, meta, error, loading, reload, setData }.
// path = null skips loading (e.g. until an id is known).
export function useApi(path) {
  const { status } = useSession();
  const [state, setState] = useState({ key: null, path: null, data: null, meta: null, error: null });
  const [version, setVersion] = useState(0);
  const ready = status === "signed-in" && path;
  const key = ready ? `${path}#${version}` : null;

  useEffect(() => {
    if (!key) return undefined;
    const controller = new AbortController();
    apiFetch(path, { signal: controller.signal }).then(
      json => setState({ key, path, data: json.data, meta: json.meta ?? null, error: null }),
      error => { if (error?.name !== "AbortError") setState({ key, path, data: null, meta: null, error }); },
    );
    return () => controller.abort();
  }, [key, path]);

  const reload = useCallback(() => setVersion(value => value + 1), []);
  const setData = useCallback(data => setState(current => ({ ...current, data: typeof data === "function" ? data(current.data) : data })), []);
  const settled = state.key === key;
  // While reloading the same resource, the previous data stays visible; another resource's data never does.
  const same = state.path === path;
  return { data: same ? state.data : null, meta: same ? state.meta : null, error: settled ? state.error : null, loading: Boolean(key) && !settled, reload, setData, authStatus: status };
}
