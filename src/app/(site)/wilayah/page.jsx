import Link from "next/link";
import { company, companyAddress } from "@/lib/company";
import { breadcrumbs, jsonLd, pageMetadata } from "@/lib/seo";
import { registry, visibleLocalPages } from "@/lib/wilayah.mjs";

export const metadata = pageMetadata({
  title: "Wilayah Layanan – Undangan Pernikahan Digital untuk Seluruh Indonesia",
  description: "Temuaku melayani undangan pernikahan digital secara online untuk acara di 38 provinsi dan 514 kabupaten/kota di Indonesia. Pilih desain, isi detail acara, lalu bagikan link undangan.",
  path: "/wilayah",
});

// Service coverage directory (SEO PRD V3.1 §7): one readable page that says the service is online and nationwide,
// with the official list of provinces and kabupaten/kota. Only local pages that passed review get a link; there is
// no page per region, typo or keyword.
export default function RegionsPage() {
  const pages = new Map(visibleLocalPages().map((page) => [page.regencyCode, page]));
  const { counts } = registry;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbs([{ name: "Beranda", path: "/" }, { name: "Wilayah Layanan", path: "/wilayah" }]))} />
      <section className="shell text-page region-page">
        <p className="eyebrow">Wilayah layanan</p>
        <h1 className="serif-heading">Undangan digital untuk pernikahan di seluruh Indonesia</h1>
        <p>Temuaku adalah layanan online. Kalian bisa memilih desain, mengisi nama, tanggal, lokasi, dan foto, lalu membagikan link undangan dari mana saja, untuk acara di kota mana pun di Indonesia. Tidak perlu datang ke kantor dan tidak ada biaya kirim.</p>
        <p>Kami tidak membuka cabang di tiap kota. Semua pesanan dilayani online, dan pertanyaan dijawab admin lewat <a href={company.whatsappUrl} target="_blank" rel="noopener noreferrer">WhatsApp</a> atau <a href={`mailto:${company.email}`}>email</a>. Alamat kami: {companyAddress}.</p>
        <div className="region-page__actions">
          <Link href="/template" className="button button--forest">Lihat katalog template</Link>
          <Link href="/faq" className="button button--outline">Baca FAQ</Link>
        </div>

        <h2 className="region-page__heading">Daftar provinsi dan kabupaten/kota</h2>
        <p>Layanan tersedia untuk {counts.provinces} provinsi dan {counts.regencies} kabupaten/kota ({counts.kabupaten} kabupaten, {counts.kota} kota). Nama dan kode wilayah mengikuti data administrasi wilayah Indonesia.</p>
        <div className="region-directory">
          {registry.provinces.map((province) => (
            <details key={province.code} className="region-directory__province">
              <summary>{province.name} <span>{province.regencies.length} kabupaten/kota</span></summary>
              <ul>
                {province.regencies.map((regency) => {
                  const page = pages.get(regency.code);
                  return <li key={regency.code}>{page ? <Link href={page.path}>{regency.name}</Link> : regency.name}</li>;
                })}
              </ul>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
