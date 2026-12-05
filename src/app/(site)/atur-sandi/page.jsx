import { Suspense } from "react";
import { AuthForm } from "@/components/account";

export const metadata = { title: "Atur Kata Sandi", robots: { index: false } };

export default function Page() {
  return (
    <Suspense fallback={<p className="shell text-page" role="status">Memuat…</p>}>
      <AuthForm mode="reset" />
    </Suspense>
  );
}
