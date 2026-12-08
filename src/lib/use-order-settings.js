"use client";

// Kept apart from order.js, which server pages import: React hooks may only be imported by client modules.
import { useEffect, useState } from "react";
import { apiUrl } from "./config";

// Client pages without server data (cart): one request per page load, same fallback as getOrderSettings.
const fallback = { serviceMode: "ADMIN_ASSISTED", whatsappNumber: null, whatsappDigits: null };
let pending = null;
function loadOrderSettings() {
  pending ??= fetch(apiUrl + "/api/catalog/order-settings", { headers: { Accept: "application/json" } })
    .then((response) => (response.ok ? response.json() : null))
    .then((body) => body?.data ?? null, () => null)
    .then((data) => {
      if (!data) pending = null;
      return data ?? fallback;
    });
  return pending;
}

// null while loading.
export function useOrderSettings() {
  const [settings, setSettings] = useState(null);
  useEffect(() => {
    let live = true;
    loadOrderSettings().then((value) => { if (live) setSettings(value); });
    return () => { live = false; };
  }, []);
  return settings;
}
