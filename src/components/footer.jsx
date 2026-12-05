import Link from "next/link";
import { Wordmark } from "./site-navigation";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-main">
          <div>
            <Wordmark />
            <p>Undangan digital untuk hari yang berarti.</p>
          </div>
          <nav aria-label="Tautan footer">
            <Link href="/template">Template</Link>
            <Link href="/tentang#cara-kerja">Cara Kerja</Link>
            <Link href="/tentang">Tentang Kami</Link>
          </nav>
          <div className="footer-contact">
            <span>Kontak demo</span>
            <a href="mailto:halo@temuaku.example">halo@temuaku.example</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Temuaku.com</span>
          <div><Link href="/privasi">Kebijakan Privasi</Link><Link href="/syarat">Syarat dan Ketentuan</Link></div>
        </div>
      </div>
    </footer>
  );
}
