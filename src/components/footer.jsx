import Link from "next/link";
import { Wordmark } from "./site-navigation";
import { company, companyAddress } from "@/lib/company";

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
            <Link href="/faq">FAQ</Link>
            <Link href="/wilayah">Wilayah Layanan</Link>
            <Link href="/tentang#kontak">Kontak</Link>
          </nav>
          <address className="footer-contact">
            <span>Kontak</span>
            <a href={`mailto:${company.email}`}>{company.email}</a>
            <a href={company.whatsappUrl} target="_blank" rel="noopener noreferrer">WhatsApp {company.phone}</a>
            <span>{companyAddress}</span>
          </address>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Temuaku.com</span>
          <div><Link href="/privasi">Kebijakan Privasi</Link><Link href="/syarat">Syarat dan Ketentuan</Link></div>
        </div>
      </div>
    </footer>
  );
}
