# Temuaku.com

Prototipe frontend multipage untuk memilih dan menyunting undangan pernikahan digital. Dibangun dengan Next.js App Router, JSX, Tailwind CSS, Motion, dan Lucide.

## Menjalankan proyek

Gunakan Node.js 20.9 atau lebih baru.

```sh
npm ci
npm run dev
```

Buka http://localhost:3000. Untuk menjalankan build produksi secara lokal, gunakan `npm run build` lalu `npm start`.

## Halaman

| Rute | Isi |
| --- | --- |
| `/` | Landing page dan coverflow 3D dengan tujuh desain. |
| `/template` | Katalog dengan pencarian, filter, pengurutan harga demo, dan favorit. |
| `/template/[slug]` | Detail desain dan tautan untuk menggunakannya. |
| `/template/[slug]/preview` | Pratinjau dengan sampul, rincian acara, dan galeri. |
| `/dashboard` | Daftar undangan aktif, draf, dan arsip demo. |
| `/editor/[slug]` | Editor dengan preview sampul secara langsung. |
| `/tentang`, `/privasi`, `/syarat` | Informasi Temuaku dan penggunaan demo. |

Navigasikan coverflow dengan panah, slider tujuh posisi, klik kartu samping, tombol panah pada keyboard, atau geser layar. Harga, undangan contoh, dan status aktif bersifat demo. Editor dan favorit menggunakan penyimpanan browser. Tautan dengan parameter `draft` memerlukan draf yang tersimpan di browser yang sama. Untuk mencoba editor tanpa menyiapkan berkas sendiri, gunakan **Pakai gambar dummy** pada sampul dan galeri, lalu pilih **Nada senja (demo)** di bagian Musik.

## Struktur dan aset

- `src/app/` berisi rute App Router dan CSS.
- `src/components/` berisi komponen halaman, coverflow, katalog, dashboard, editor, dan pratinjau.
- `src/lib/templates.js` berisi tujuh template demo.
- `public/images/wedding-placeholder.webp` adalah ilustrasi dummy lokal berasio 16:6 untuk hero, sampul demo, dan galeri. `public/audio/ambient-demo.wav` berisi audio sintetis berdurasi lima detik untuk pratinjau.
- Thumbnail undangan dirender oleh `InvitationCard` dari data dan gaya tiap desain. Font Anton, Playfair Display, dan Plus Jakarta Sans dimuat dari paket lokal melalui `next/font`.
