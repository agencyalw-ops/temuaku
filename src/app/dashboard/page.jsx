import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard";

export const metadata = { title: "Dashboard", robots: { index: false } };

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="shell text-page" role="status">Memuat dashboard…</p>}>
      <Dashboard />
    </Suspense>
  );
}
