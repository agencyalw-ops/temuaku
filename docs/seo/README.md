# SEO V3.1: wilayah, pencarian, dataset keyword (P0 tanpa DB)

## Yang ada di repo
- `src/data/wilayah.json` berisi 38 provinsi dan 514 kabupaten/kota dengan kode resmi. Sumbernya tercatat di file beserta sha256. Untuk membangun ulang dari CSV sumber: `npm run seo:wilayah -- <provinces.csv> <regencies.csv>`.
- `src/lib/search-query.mjs` menafsirkan pencarian katalog: normalisasi, typo dengan saran "Maksud Anda …?", nama wilayah, kata kategori, dan kata umum seperti "undangan nikah". Modul ini hanya jalan di server.
- `/wilayah` adalah satu halaman direktori layanan nasional. Tidak ada halaman per kota, per typo, atau per keyword.
- `src/content/wilayah/pages.mjs` berisi halaman lokal. Statusnya DRAFT sampai lolos `publishProblems()`.
- `docs/seo/keyword-summary.json` hanya berisi angka, tanpa daftar keyword.

## Dataset keyword (di luar git)
`npm run seo:keywords -- <Keywords-Part-01.md> <Keywords-Part-02.md>` menulis CSV ke `data/seo/` (folder ini di-gitignore) dan memperbarui ringkasan. Semua baris adalah kandidat sintetis tanpa volume pencarian. Jumlah keyword bukan jumlah halaman, dan juga bukan jumlah halaman terindeks.

## Menerbitkan halaman lokal (Bekasi, Wonosobo, …)
1. Isi `sections` di `pages.mjs` dengan teks lokal yang asli dari pemilik.
2. Isi `evidence` dengan sumber adat setempat, izin cerita pelanggan, atau perjanjian mitra.
3. Isi `reviewedBy` dan `reviewedAt`.
4. Ubah `status` menjadi `"PUBLISHED"`.

Halaman yang belum lolos tetap 404 di produksi dan tidak masuk sitemap. Di `npm run dev`, draft tampil dengan noindex. Jangan membuat kantor, ulasan, atau harga lokal palsu, dan jangan membuat halaman yang hanya mengganti nama kota.
