import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: "Dashboard", robots: { index: false } };

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="shell text-page"><ListSkeleton label="Memuat dashboard…" /></div>}>
      <Dashboard />
    </Suspense>
  );
}
