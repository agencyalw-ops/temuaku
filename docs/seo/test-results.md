# SEO Indexing Recovery PRD v4.1: hasil audit dan tes (18 Des 2026)

Hasil ini mengukur kesiapan teknis saja. Keputusan Google untuk mengindeks atau tidak adalah hal eksternal dan dilaporkan terpisah.

## Ringkasan

- **Daftar 45 URL dari Search Console: BLOCKED.** Ekspor GSC tidak tersedia untuk audit ini, karena akses GSC hanya dimiliki pemilik. Sebagai gantinya, `npm run seo:audit` menelusuri situs live seperti crawler: robots.txt, sitemap.xml, lalu setiap `<a href>` internal di halaman publik. Hasilnya **90 URL yang bisa ditemukan**: 32 indexable dan 58 noindex. Detail per URL ada di `indexing-audit.csv`.
- **Noindex yang bisa ditemukan (58), semuanya sengaja:**
  - 50 × `/template/{slug}/preview` dan `/coba` (25 template × 2 link)
  - 5 × `/dashboard?view=…`
  - 1 × `/template?favorit=1`
  - 2 × `/privasi` dan `/syarat` (teks masih placeholder)

  Tidak ada halaman publik yang eligible tetapi kena noindex: **0 temuan P0 dan 0 temuan P1**.
- **Penyebab lonjakan noindex (+28 antara 14 dan 18 Des), dugaan kuat:** 20 template baru terbit pada 12 Des. Masing-masing punya link Preview dan Coba Edit yang memang noindex, jadi totalnya 40 URL noindex baru. Google menelusurinya bertahap: 3 → 31, dan diperkirakan masih naik sampai sekitar 50+. Ini pola yang normal dan tidak perlu diperbaiki. Untuk memastikannya per URL, perlu ekspor GSC (kategori "Dikecualikan oleh tag noindex").
- **Perubahan yang ikut live pada 18 Des** (commit `9a53f74`, sempat tertahan karena login GitHub):
  - Template yang tidak dikenal sekarang memberi 404 asli ke crawler. Sebelumnya status 200 dengan noindex, sehingga masuk kategori noindex.
  - Akibatnya, URL template lama yang sudah dihapus atau berganti nama bisa berpindah ke kategori **Not found (404)**. Itu benar dan bukan regresi.
- **Kandidat "Crawled/Discovered, not indexed": 5 template uji yang terbit 5 Des** dengan deskripsi kosong atau isi uji: `doodle` ("doodle"), `editorial` ("jhgj"), `fly`, `handwrite`, `spectrum`. Halamannya tipis dan namanya huruf kecil. Pilihan keputusan untuk pemilik ada di admin: tulis deskripsi asli, atau tarik dari katalog.

## Matriks tes

Status: PASS, FAIL, BLOCKED (butuh akses atau data pemilik), N/A, NOT RUN.

| ID | Status | Bukti / catatan |
|---|---|---|
| IDX-01 | BLOCKED | Ekspor GSC lima kategori butuh akses pemilik. Penggantinya: inventaris crawl 90 URL |
| IDX-02 | PASS (inventaris crawl) | 58 noindex terklasifikasi, semuanya sengaja. Pencocokan ke 31 URL GSC: BLOCKED |
| IDX-03 | PASS | Tidak ada halaman eligible yang noindex (audit live) |
| IDX-04 | PASS | Halaman akun tanpa login: shell noindex tanpa data; data diambil setelah login |
| IDX-05 | PASS (kode) | Undangan: `X-Robots-Tag: noindex, nofollow, noimageindex`, tidak di sitemap. Halaman pelanggan tidak dibuka (privasi) |
| IDX-06 | NOT RUN | Draft dan media privat tidak diuji ulang di audit ini |
| IDX-07 | BLOCKED | Butuh 7 URL dari GSC. Semua template terbit ada di sitemap dan tertaut dari katalog (≤ 2 klik dari beranda) |
| IDX-08 | BLOCKED | Butuh 4 URL dari GSC. Kandidat: 5 template uji (lihat ringkasan) |
| IDX-09 | PASS | `http://` dan `www.` → 308 → `https://temuaku.com/`, tanpa loop |
| IDX-10 | PASS | `/` 200, canonical `https://temuaku.com`, 1 H1 |
| IDX-11 | PASS | 25 detail template: 200, canonical ke diri sendiri di `<head>` untuk crawler, 1 H1 |
| IDX-12 | PASS | Slug tidak dikenal: 404 untuk crawler, halaman 404 noindex untuk browser |
| IDX-13 | PASS | robots.txt 200, Allow `/`, GPTBot Disallow, sitemap absolut HTTPS |
| IDX-14 | PASS | sitemap.xml 200, 30 URL, semuanya 200 indexable, tanpa duplikat |
| IDX-15 | PASS | Tidak ada URL privat, preview, akun atau undangan di sitemap |
| IDX-16 | PASS (desain) | Sitemap dibangun per request dari cache katalog (beberapa menit); draft lokal tidak masuk |
| IDX-17 | PASS | `lastModified` = `publishedAt` template, bukan waktu request |
| IDX-18 | PASS | Noindex global hanya untuk non-produksi; canonical per halaman, tidak diwarisi |
| IDX-19 | PASS | Judul dan deskripsi unik di halaman prioritas. Catatan: 5 template uji tipis |
| IDX-20 | PASS | Semua URL eligible tertaut lewat `<a href>`; tidak ada halaman yatim (orphan) |
| IDX-21 | PASS | Render mobile 390 px dicek dengan screenshot (sesi sebelumnya); konten utama ada |
| IDX-22 | PASS | H1, deskripsi, harga dan link ada di HTML server |
| IDX-23 | PASS | Beranda sekarang 1 H1; judul desktop memakai `role="heading"` |
| IDX-24 | PASS (smoke) | 90 URL publik 200 atau 404 sesuai kebijakan, tanpa blokir. UA tiruan bukan bukti crawler terverifikasi |
| IDX-25 | BLOCKED | Log firewall Vercel untuk 1 request Googlebot yang ditolak butuh dashboard pemilik |
| IDX-26 | PASS (kode) | Non-produksi: robots `Disallow: /` dan noindex global (`VERCEL_ENV`) |
| IDX-27 | PASS | Organization (+`@id`, logo) dan WebSite (+`@id`, publisher) |
| IDX-28 | PASS | Nama, URL, ikon dan kontak konsisten. `sameAs` menunggu akun resmi dari pemilik |
| IDX-29 | PASS | Dataset keyword di luar git dan bundle; tidak ada halaman massal |
| IDX-30 | NOT RUN | Koleksi 7/7 tidak disentuh perubahan ini |
| IDX-31 | NOT RUN | Alur WhatsApp/order tidak disentuh perubahan ini |
| IDX-32 | PASS | Tidak ada akses lintas DB baru |
| IDX-33 | PASS (lab) | CLS detail template 0,16 → 0 (Chrome emulasi mobile). PSI kena kuota |
| IDX-34 | BLOCKED | Test Live URL di GSC dilakukan pemilik |
| IDX-35 | BLOCKED | Request indexing atau validasi dilakukan pemilik |
| IDX-36 | BLOCKED | Pencatatan kueri AI search dilakukan pemilik (lihat langkah di bawah) |
| IDX-37 | PASS | `npm test` 15/15, `eslint` bersih, `next build` sukses |
| IDX-38 | PASS | Route tidak valid: 404 (template untuk crawler, wilayah, slug undangan) |
| IDX-39 | BLOCKED | Dua URL 404 dari GSC belum ada. Kemungkinan: slug template lama atau undangan kedaluwarsa |
| IDX-40 | PASS | Halaman yang dihapus: 404 asli, tidak di-redirect ke beranda |
| IDX-41 | N/A | Tidak ditemukan URL aktif yang salah 404 |
| IDX-42 | N/A | Tidak ada URL yang pindah |
| IDX-43 | PASS (kode) | Katalog gagal: metadata noindex tanpa 404 permanen; error tidak di-cache |
| IDX-44 | PASS | 0 link internal rusak di 90 URL; 0 URL invalid di sitemap |
| IDX-45 | PASS sebagian | Pola route dan tanggal rilis didokumentasikan; selisih historis per URL BLOCKED (tidak ada ekspor 14 Des) |
| IDX-46 | PASS | Audit live: 0 P0 |
| IDX-47 | PASS | Tes unit: draft lokal 404 dan tidak masuk sitemap |
| IDX-48 | BLOCKED | Riwayat dan validasi GSC ada di akun pemilik |
| IDX-49 | PASS | `tests/seo-indexing-policy.test.mjs`: 6 fixture pelanggaran → P0 |
| IDX-50 | PASS | Smoke produksi setelah deploy: robots, sitemap, 90 URL sesuai kebijakan |

## Langkah Search Console untuk pemilik
1. Buka Pengindeksan halaman, klik tiap kategori, lalu **Ekspor** (CSV). Simpan ke `docs/seo/` agar audit bisa mencocokkan per URL.
2. Untuk "Dikecualikan oleh tag noindex": URL `/preview`, `/coba`, `/dashboard`, `/template?…`, `/privasi` dan `/syarat` memang sengaja. **Jangan** klik Validasi Perbaikan untuk kategori ini.
3. Untuk "Tidak ditemukan (404)": jika URL-nya slug template lama atau link undangan kedaluwarsa, 404 itu benar. Tidak perlu tindakan.
4. Untuk "Dirayapi/Ditemukan – belum diindeks": perbaiki dulu 5 template uji di admin, lalu jalankan Periksa URL → Uji URL Live → Minta pengindeksan, untuk halaman prioritas saja.
5. Untuk "Halaman dengan pengalihan": jika URL-nya `http://` atau `www.`, itu normal. Biarkan validasi yang sudah berjalan.
6. Kirim ulang `https://temuaku.com/sitemap.xml` di menu Sitemap. Lakukan hal yang sama di Bing Webmaster Tools.
7. Jika AI Overview menganggap "temuaku" salah ketik: kirim feedback di hasil Google, lalu catat kueri, tanggal dan screenshot.

## Rollback
Kembalikan commit SEO terkait lewat `git revert` di `user-backend`, merge ke `main`, lalu jalankan `npm run seo:audit -- --gate` lagi. Jangan memulihkan sitemap lama dari cache jika berisi URL privat.
