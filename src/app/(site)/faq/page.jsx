import Link from "next/link";
import { company, companyAddress } from "@/lib/company";
import { breadcrumbs, jsonLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "FAQ – Pertanyaan Seputar Undangan Pernikahan Digital",
  description: "Jawaban singkat seputar Temuaku: harga Paket Basic, isi paket, masa aktif 7 hari sejak terbit, cara membuat dan membagikan undangan, pembayaran, dan refund.",
  path: "/faq",
});

// Current Paket Basic terms (every template in the catalog today). Update here when the bundles change in the admin.
const basic = { price: "Rp 75.000", activeDays: 7, activationDays: 7, maxPhotos: 4, maxMusicMb: 4, purgeDays: 30 };

// Each answer: paragraphs (before), an optional list (bullets or steps) and paragraphs after it. The same text feeds
// the page and the FAQPage structured data, so both always say the same thing.
const faqs = [
  {
    q: "Apa itu Temuaku?",
    before: ["Temuaku adalah layanan undangan pernikahan digital. Kamu memilih desain dari katalog, mengisi nama, tanggal, lokasi, dan foto, lalu membagikan link undangan ke tamu lewat WhatsApp atau media sosial."],
  },
  {
    q: "Berapa harga undangan di Temuaku?",
    before: [`Saat ini semua template tersedia dalam Paket Basic seharga ${basic.price} per undangan. Harga terbaru selalu tercantum di halaman tiap template. Kalau punya kode voucher, masukkan saat checkout.`],
  },
  {
    q: "Apa saja yang saya dapat di Paket Basic?",
    list: [
      "Satu undangan dari template pilihan",
      "Nama mempelai, tanggal, dan lokasi acara sesuai data kamu",
      `Galeri foto, maksimal ${basic.maxPhotos} foto`,
      `Musik latar, file maksimal ${basic.maxMusicMb} MB`,
      "Hitung mundur menuju hari acara",
      "Tombol peta lokasi yang membuka Google Maps",
      `Masa aktif ${basic.activeDays} hari sejak pertama kali diterbitkan`,
    ],
  },
  {
    q: "Bisakah saya mencoba sebelum membeli?",
    before: ["Bisa. Buka halaman template dan pilih Coba Edit. Kamu bisa mengisi nama dan foto sendiri untuk melihat hasilnya. Pratinjau ini diberi tanda \"Pratinjau\", dan foto yang kamu coba tidak disimpan."],
  },
  {
    q: "Bagaimana cara membuat undangan?",
    steps: [
      "Pilih template dan paket, lalu tambahkan ke keranjang atau pilih Beli Sekarang.",
      "Bayar lewat halaman pembayaran.",
      "Isi data undangan di editor dan cek pratinjaunya.",
      "Terbitkan undangan.",
      "Bagikan link-nya ke tamu.",
    ],
    after: ["Kamu perlu akun Temuaku. Daftar bisa dengan email atau akun Google."],
  },
  {
    q: "Kapan masa aktif undangan mulai dihitung?",
    before: [`Masa aktif ${basic.activeDays} hari dihitung sejak undangan pertama kali diterbitkan, bukan sejak pembayaran. Hitungannya tetap berjalan walaupun undangan disembunyikan sementara. Tips: terbitkan undangan saat kamu siap menyebarkannya.`],
  },
  {
    q: "Berapa lama waktu saya untuk menerbitkan undangan setelah membayar?",
    before: [`Undangan perlu diterbitkan paling lambat ${basic.activationDays} hari setelah pembayaran. Kalau batas ini terlewat, undangan tidak bisa diterbitkan sendiri. Hubungi kami untuk dibantu.`],
  },
  {
    q: "Apa yang terjadi setelah masa aktif berakhir?",
    before: [`Link undangan akan mengarah ke beranda Temuaku. Data undangan dijadwalkan dihapus permanen ${basic.purgeDays} hari setelah masa aktif berakhir. Paket Basic saat ini belum menyediakan perpanjangan.`],
  },
  {
    q: "Apakah isi undangan bisa diubah setelah diterbitkan?",
    before: ["Bisa. Teks dan foto tetap bisa diubah selama undangan masih aktif, dan perubahannya tampil di link yang sama. Kamu juga bisa menyembunyikan undangan lalu menerbitkannya lagi selama masa aktif."],
  },
  {
    q: "Bagaimana cara membagikan undangan?",
    before: ["Setelah terbit, salin link undangan dari dashboard atau gunakan tombol bagikan, lalu kirim lewat WhatsApp, Instagram, atau aplikasi lain."],
  },
  {
    q: "Apakah undangan saya akan muncul di Google?",
    before: ["Tidak. Halaman undangan pelanggan ditandai agar tidak masuk hasil pencarian. Namun siapa pun yang menerima link-nya tetap bisa membukanya, jadi bagikan hanya ke tamu yang kamu undang."],
  },
  {
    q: "Metode pembayaran apa saja yang tersedia?",
    before: ["Pembayaran diproses oleh Midtrans. Pilihan metode yang tersedia, misalnya transfer virtual account bank atau QRIS, tampil di halaman pembayaran."],
  },
  {
    q: "Bagaimana kalau pembayaran gagal atau kedaluwarsa?",
    before: ["Template akan tetap ada di keranjang dengan status belum dibayar, dan kamu bisa memilih Bayar ulang. Selama satu pembayaran masih berjalan, item tersebut dikunci sehingga tidak terbayar dua kali."],
  },
  {
    q: "Apakah bisa refund?",
    before: ["Selama undangan belum pernah diterbitkan, kamu bisa mengajukan refund dari halaman detail pesanan. Dana yang dikembalikan sebesar 80% dari jumlah yang dibayar (dibulatkan ke bawah) dan diproses oleh tim kami. Email akun harus sudah terverifikasi. Untuk undangan yang sudah terbit, hubungi kami."],
  },
  {
    q: "Bagaimana cara menghubungi Temuaku?",
    before: [`Email ke ${company.email} atau WhatsApp ke ${company.phone}. Alamat kami: ${companyAddress}.`],
  },
];

const answerText = ({ before = [], list, steps, after = [] }) =>
  [...before, ...(list ?? []).map((item) => `- ${item}`), ...(steps ?? []).map((item, index) => `${index + 1}. ${item}`), ...after].join("\n");

const faqJsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: answerText(item) },
    })),
  },
  breadcrumbs([{ name: "Beranda", path: "/" }, { name: "FAQ", path: "/faq" }]),
];

export default function FaqPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqJsonLd)} />
      <section className="shell text-page faq-page">
        <p className="eyebrow">Bantuan</p>
        <h1 className="serif-heading">Pertanyaan yang Sering Diajukan</h1>
        <p>Jawaban singkat seputar undangan pernikahan digital Temuaku. Tidak menemukan jawabannya? <Link href="/tentang#kontak">Hubungi kami</Link>.</p>
        <div className="faq-list">
          {faqs.map(({ q, before = [], list, steps, after = [] }) => (
            <section key={q} className="faq-item">
              <h2>{q}</h2>
              {before.map((text) => <p key={text}>{text}</p>)}
              {list && <ul>{list.map((item) => <li key={item}>{item}</li>)}</ul>}
              {steps && <ol>{steps.map((item) => <li key={item}>{item}</li>)}</ol>}
              {after.map((text) => <p key={text}>{text}</p>)}
            </section>
          ))}
        </div>
        <Link className="button button--forest" href="/template">Lihat template</Link>
      </section>
    </>
  );
}
