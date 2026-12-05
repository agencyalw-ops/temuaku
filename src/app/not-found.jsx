import Link from "next/link";
import { Wordmark } from "@/components/site-navigation";

export default function NotFound() {
  return (
    <main className="shell text-page">
      <Wordmark />
      <h1 className="serif-heading">Halaman tidak ditemukan.</h1>
      <p>Jelajahi katalog untuk melihat desain undangan yang tersedia.</p>
      <Link className="button button--forest" href="/template">Buka katalog</Link>
    </main>
  );
}
