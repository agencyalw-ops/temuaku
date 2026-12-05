import { Suspense } from "react";
import { AuthCallback } from "@/components/account";

export const metadata = { title: "Masuk", robots: { index: false } };

export default function CallbackPage() {
  return (
    <Suspense fallback={<p className="shell text-page" role="status">Menyelesaikan login…</p>}>
      <AuthCallback />
    </Suspense>
  );
}
