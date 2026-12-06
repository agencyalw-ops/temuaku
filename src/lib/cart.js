"use client";

// Account cart (Payment Recovery & Cart PRD v1.1). The cart lives on the server, so it follows the customer across
// devices and logins. Lines are wishes, not orders: prices shown are estimates and checkout recomputes them.
// Components that change the cart call notifyCartChanged() so the header badge refreshes.
import { useEffect, useState } from "react";
import { apiFetch } from "./api";
import { useSession } from "./supabase";

const changed = "temuaku:cart-changed";

export function notifyCartChanged() {
  window.dispatchEvent(new Event(changed));
}

export async function addToCart(templateId, bundleId) {
  const { data } = await apiFetch("cart/items", { method: "POST", body: { templateId, bundleId } });
  notifyCartChanged();
  return data;
}

// Number of lines for the header badge; null while unknown or signed out. refreshKey (e.g. the path) refetches.
export function useCartCount(refreshKey) {
  const { status } = useSession();
  const [count, setCount] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const bump = () => setVersion((value) => value + 1);
    window.addEventListener(changed, bump);
    return () => window.removeEventListener(changed, bump);
  }, []);

  useEffect(() => {
    if (status !== "signed-in") return undefined;
    const controller = new AbortController();
    apiFetch("cart/count", { signal: controller.signal }).then(
      ({ data }) => setCount(data.count),
      () => {},
    );
    return () => controller.abort();
  }, [status, version, refreshKey]);

  return status === "signed-in" ? count : null;
}
