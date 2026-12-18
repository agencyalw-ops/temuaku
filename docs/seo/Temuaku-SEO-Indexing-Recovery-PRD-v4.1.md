# Temuaku.com — SEO Indexing Recovery & AI Discovery PRD

**Version:** 4.1 | **Tanggal:** 18 Desember 2026 | **Priority:** P0/P1 | **Status:** Proposed — implementation and verification pending

## 1. Executive summary

Memperbaiki kelayakan pengindeksan halaman publik Temuaku.com, mengidentifikasi penyebab URL yang belum diindeks, menjaga privasi undangan pelanggan, dan memperkuat identitas Temuaku dalam Google Search serta pencarian AI. PRD ini menggantikan PRD Indexing Recovery V4.0 dan merupakan update tambahan terhadap SEO Nationwide V3.1, bukan pengganti seluruh fitur atau instruksi untuk membuat halaman bagi setiap keyword.

### Baseline berdasarkan screenshot Search Console

| Kategori | 14 Des | 18 Des | Delta | Prioritas audit |
|---|---:|---:|---:|---|
| Excluded by noindex | 3 | 31 | +28 | P0 jika halaman publik eligible; normal jika disengaja |
| Not found (404) | 0* | 2 | +2 | P0 jika URL aktif; normal jika sengaja dihapus |
| Discovered — currently not indexed | 8 | 7 | -1 | P1 |
| Crawled — currently not indexed | 2 | 4 | +2 | P1 |
| Page with redirect | 1 | 1 | 0 | P1 jika salah target |
| **Total** | **14** | **45** | **+31** | Audit seluruh kategori |

*0 berarti kategori tidak tampil pada screenshot sebelumnya, bukan bukti bahwa tidak ada 404 di seluruh situs. Pada screenshot terbaru, validasi empat kategori pertama belum dimulai; validasi redirect dimulai. Noindex mencakup 31/45 (68,89%) dan naik 28 URL. Perubahan agregat tidak membuktikan bahwa URL yang sama berpindah kategori, terjadi regresi source code, atau ranking turun. Jumlah halaman terindeks dan daftar URL belum tersedia. Laporan dapat tertinggal dari kondisi live. Catat tanggal pembaruan data GSC yang sebenarnya ketika tersedia.

### Prioritas eksekusi

- P0: ekspor semua kategori; periksa apakah noindex pada halaman publik tidak disengaja; audit dua 404, sitemap, canonical, dan keamanan data.
- P1: investigasi 7 discovered dan 4 crawled; periksa redirect yang sedang divalidasi; perbaiki kualitas halaman dan akses crawler.
- P2: perluasan SEO nasional setelah technical gate lulus; tidak membuat halaman lokasi atau typo secara massal.

### Baseline Vercel dari screenshot sebelumnya (13 Desember 2026, past day)

| Crawler | Allowed | Denied |
|---|---:|---:|
| Googlebot | 141 | 1 |
| GoogleOther | 300 | 0 |
| OAI-SearchBot | 4 | 0 |
| Total | 445 | 1 |

445/446 = 99,78% allowed. Firewall allowed tidak menjamin HTTP 200 atau konten berhasil dirender. Satu request Googlebot denied harus diperiksa path, host dan alasan. Tidak ada custom firewall maupun IP blocking pada screenshot; managed rulesets terlihat membutuhkan upgrade. Tidak ada dasar untuk mematikan proteksi atau membeli upgrade khusus SEO sebelum audit.

## 2. Goals dan non-goals

- 100% URL dalam daftar 45 URL diklasifikasikan dan memiliki evidence serta keputusan perbaikan/pengecualian yang sah.
- 100% URL publik eligible dalam inventaris yang diuji: respons final 200, crawlable, tidak noindex, canonical valid, konten utama tersedia, dan dapat ditemukan melalui internal link.
- 100% entri sitemap adalah URL canonical publik eligible dengan respons 200; tidak memasukkan URL privat, redirect, 404, atau noindex.
- Tidak ada kebocoran data pelanggan atau draft; tidak ada regression pada transaksi, mobile navigation, desain, koleksi tepat 7 item/7 slide, atau database terpisah.
- Target operasional: tidak ada pemblokiran crawler sah yang tidak disengaja pada halaman publik yang diuji; semua kejadian ditinjau, bukan bypass blanket.
- Indexing/ranking/AI citation adalah hasil keputusan platform eksternal, bukan kriteria yang dapat dijamin developer. Pantau terpisah dari technical readiness.
- Non-goals: mass submission, Google Indexing API untuk halaman komersial biasa, keyword stuffing, halaman lokasi duplikat, fake reviews, fake kantor lokal, membangun ulang platform atau menambah infrastruktur berbayar tanpa persetujuan.

## 3. Scope dan actors

User publik, pelanggan login, tamu undangan, admin, search crawler, QA engineer. Scope: Next.js User App (public/storefront/guest routes), Admin App (opsional reporting dan publikasi metadata), internal API katalog, Vercel deployment, GSC, Bing, serta crawler pencarian AI. Pertahankan batas Admin DB/User DB; jangan membuat akses langsung lintas database. Tidak perlu DB baru untuk audit awal.

## 4. Audit workflow dan evidence registry

1. Export Search Console > Pengindeksan halaman > setiap kategori > contoh URL. Bila contoh tidak lengkap, catat coverage dan minta export yang tersedia; jangan menyatakan semua 45 diperiksa tanpa bukti.
2. Buat `docs/seo/indexing-audit.csv` dengan kolom `url,category,observed_at,last_crawl,route_type,expected_indexable,http_status,final_url,redirect_chain,robots_txt_allowed,meta_robots,x_robots_tag,declared_canonical,google_selected_canonical,sitemap_member,rendered_content,internal_link_source,firewall_action,root_cause,priority,owner,fix_commit,test_status,gsc_validation_status,evidence_path`.
3. Gunakan GET (bukan hanya HEAD), ikuti redirect secara terbatas, simpan header dan HTML publik serta hasil render mobile. Sanitasi cookies, token, identitas dan konten privat sebelum menyimpan bukti.
4. Kelompokkan URL menjadi eligible, intentionally excluded, redirected alias, removed/not found, atau unknown. Unknown adalah blocker investigasi, bukan otomatis bug.
5. Periksa URL Inspection indexed report dan Test Live URL. Rekam perbedaan. Live test tidak membuktikan URL sudah diindeks dan tidak menentukan Google-selected canonical secara pasti.
6. Identifikasi root cause, implementasikan perbaikan minimal, jalankan regression, deploy setelah approval, ulangi live test, submit validasi/pengindeksan bila sesuai, pantau laporan.

## 5. Route indexing policy

Nama route berikut contoh; petakan ke route aktual terlebih dahulu. Tidak membuat halaman baru hanya agar tabel ini terpenuhi.

| Route type | Index policy | HTTP / access | Sitemap |
|---|---|---|---|
| `/`, katalog `/templates`, detail template published | Eligible index | Public 200 | Ya |
| Harga, about, FAQ, cara kerja, artikel published | Eligible jika nyata dan berkualitas | Public 200 | Ya |
| Landing wilayah approved | Eligible jika konten unik bermanfaat | Public 200 | Ya |
| Search/filter/sort/query variants | Pilih kebijakan berdasarkan nilai unik; duplikat canonical atau noindex sesuai kasus | Public | Tidak untuk duplikat |
| Login, register, cart, checkout | Noindex | Auth jika diperlukan | Tidak |
| Dashboard user/admin dan API privat | Auth/RBAC; noindex untuk HTML yang dapat diakses crawler sebagai halaman login/error | 401/403 atau redirect login yang tepat | Tidak |
| Draft preview dan media privat | Auth/token terbatas; noindex defense-in-depth | Unauthorized ditolak | Tidak |
| Undangan pelanggan aktif | Noindex; public-by-link sesuai produk, private jika diminta | Public 200 bila memang dibagikan | Tidak |
| Expired invitation | Sesuai business rule: redirect homepage; tidak diindeks | Redirect sesuai kemungkinan reaktivasi; jangan permanent bila masih dapat aktif kembali | Tidak |
| Template draft/deleted | Tidak eligible; 404/410 jika benar-benar tidak tersedia, atau route privat yang tepat | 404/410/auth | Tidak |
| www/http alias | Redirect ke canonical HTTPS | 301/308 jika permanen | Tidak |
| Staging/preview deployment | Access protection; noindex defense-in-depth | Protected | Tidak |

Noindex bukan keamanan. Robots.txt juga bukan akses kontrol. URL yang harus di-noindex dan bisa dibaca publik perlu crawlable agar mesin pencari melihat instruksi tersebut; untuk URL yang benar-benar rahasia gunakan autentikasi, bukan membuka akses demi SEO. Jangan membocorkan token melalui sitemap, log, atau structured data.

## 6. Functional requirements

### FR-01 — Noindex audit (31 URL)
- Audit root layout dan nested layouts, page metadata/generateMetadata, middleware/proxy, headers dari Next.js/Vercel dan reverse proxy, HTML robots meta dan X-Robots-Tag (termasuk crawler-specific directives).
- Public eligible: hapus noindex yang tidak disengaja pada sumbernya; jangan menimpa lewat JavaScript setelah hydration. Pastikan preview/staging tetap terlindungi.
- Intentionally excluded: pertahankan dan dokumentasikan. Hapus dari sitemap. Jangan meminta pengindeksan.
- Jika ada instruksi bertentangan, cari dan hilangkan sumber konflik; deklarasi index tidak otomatis mengalahkan noindex.
- AC: setiap URL noindex terklasifikasi; halaman eligible tidak lagi memiliki instruksi noindex pada live response; halaman sensitif tetap aman.

### FR-01B — Investigasi lonjakan noindex (+28)
- Audit perubahan Git/deployment sejak 14 Desember, catat deployment ID, environment, perubahan metadata, route groups, sitemap eligibility, status publikasi konten, dan cache.
- Gunakan export GSC lama jika tersedia untuk membandingkan himpunan URL (new, persistent, resolved); jika tidak tersedia, tandai historical diff BLOCKED. Jangan menyamakan delta agregat dengan 28 bug.
- Kelompokkan 31 URL berdasarkan pola route aktual (catalog/detail, wilayah, auth, invitation, parameter, staging, lainnya). Ukur jumlah intentional/accidental/unknown. Hanya accidental yang diperbaiki.
- Jika sistem SEO wilayah memakai status DRAFT/REVIEW/PUBLISHED, pastikan hanya halaman approved/published eligible yang bisa masuk sitemap. Draft tetap dikecualikan; kegagalan fetch sementara tidak boleh mengubah permanen eligibility.
- Tambahkan regression gate berbasis route fixtures dari setiap kelompok dan cek HTML serta header final; cek juga cache hit/miss, mobile dan desktop. Jangan memakai override global index:true sebagai solusi.
- AC: pola penyebab lonjakan teridentifikasi sejauh bukti memungkinkan; setiap keputusan terdokumentasi; test mencegah noindex publik dan kebocoran privat pada deployment berikutnya.

### FR-02 — Discovered but not indexed (7 URL)
- Verifikasi status terakhir, sitemap, crawl permission, canonical, HTTP GET, redirect, server health dan Vercel logs.
- Tambahkan crawlable `<a href>` / Next Link dari halaman relevan; jangan mengandalkan click handler atau pencarian internal saja.
- Hilangkan orphan pages; target maksimal 3 navigasi link dari homepage untuk halaman komersial prioritas bila memungkinkan.
- Pastikan konten penting tidak tertunda hingga interaksi/scroll atau lazy loading yang menghilangkan konten dari rendered HTML.
- AC: URL eligible dapat ditemukan lewat sitemap dan internal link, respons sehat, hasil live test layak; jika Google belum crawl, status external pending tetap dicatat.

### FR-03 — Crawled but not indexed (4 URL)
- Bandingkan HTML awal dan rendered DOM, unique title, heading, deskripsi, isi utama, canonical, structured data, soft-404, data kosong, kesamaan halaman serta intent.
- Periksa apakah detail template hanya gambar atau iframe tanpa deskripsi yang membantu. Tampilkan nama, gaya, fitur, paket/harga aktual, cara pesan dan preview yang relevan.
- Konsolidasi halaman duplikat bila benar-benar ekuivalen; jangan canonical ke homepage untuk halaman unik. Perbaiki halaman tipis berdasarkan manfaat, bukan jumlah kata arbitrer.
- AC: tiap URL memiliki analisis konten dan keputusan keep/improve/consolidate/exclude; status live dan bukti perbaikan dicatat. Tidak menganggap request indexing sebagai jaminan.

### FR-04 — Redirect (1 URL)
- Identifikasi sumber, tujuan dan seluruh chain. Redirect permanen 301/308 untuk alias yang memang permanen; sementara 302/307 untuk kondisi sementara bila tepat.
- Tidak boleh ada loop, chain yang tidak diperlukan, redirect menuju login untuk halaman publik, atau tujuan 4xx/5xx.
- Link internal dan sitemap menunjuk langsung ke URL final eligible; sumber redirect tidak perlu dipaksa index.
- AC: redirect valid mencapai tujuan yang semestinya; jika target eligible, respons 200 dan canonical konsisten.

### FR-04B — Not found / HTTP 404 (2 URL)
- Ekspor URL asli dan periksa GET, response final, referral/internal links, sitemap, deployment, slug serta keberadaan resource pada katalog.
- Jika template/halaman seharusnya aktif, pulihkan route/data atau perbaiki link salah. Bedakan resource tidak ditemukan dari kegagalan API/DB sementara: jangan ubah error upstream menjadi 404 atau 200 kosong.
- Jika URL pindah permanen dan ada pengganti yang benar-benar ekuivalen, gunakan 301/308 ke URL pengganti; perbarui link dan sitemap.
- Jika URL tidak pernah ada atau sengaja dihapus tanpa pengganti, pertahankan 404/410 yang sebenarnya, keluarkan dari sitemap dan hapus link internal yang rusak. Jangan redirect semua 404 ke homepage. Kebijakan expired invitation tetap berlaku khusus lifecycle undangan.
- Periksa status HTTP aktual Next.js termasuk streamed not-found response; pastikan halaman tidak ditemukan tidak menghasilkan halaman 200 yang menyerupai konten kosong. Jangan memblokir URL 404 di robots.txt hanya untuk menghilangkan laporan.
- AC: dua URL mempunyai keputusan restore / redirect-equivalent / keep-404-or-410, bukti HTTP GET dan sumber discovery; tidak ada broken internal link atau URL 404 di sitemap.

### FR-05 — Metadata Next.js
- Inspect versi Next.js/App Router atau Pages Router yang terpasang sebelum menentukan file. Contoh lokasi App Router: `app/layout.tsx`, `app/(public)/layout.tsx`, `app/templates/[slug]/page.tsx`, `app/robots.ts`, `app/sitemap.ts`, `middleware.ts` atau `proxy.ts`, `next.config.*`.
- Gunakan `metadataBase` canonical production; title dan description unik dan faktual; alternates.canonical per URL final. Jangan set canonical homepage secara global sehingga diwarisi semua detail.
- Robots policy per route group; metadata private tidak menular ke public. Hindari tag robots ganda atau conflicting headers.
- Open Graph, favicon, language `id-ID`/`id` sesuai format masing-masing, dan social sharing konsisten. Jangan menambahkan meta keywords massal.
- AC: inspect response actual dari build production untuk setiap jenis route, bukan hanya source config.

### FR-06 — Robots.txt
- Satu endpoint resmi `/robots.txt`, HTTP 200, text/plain, sintaks valid; sitemap absolut HTTPS.
- Izinkan crawler pencarian sah mengakses konten publik, CSS/JS yang dibutuhkan rendering, dan aset yang memang publik.
- Periksa grup user-agent spesifik agar kebijakan wildcard tidak diasumsikan diwarisi. Pisahkan pilihan izin search dan training jika diperlukan. Tidak whitelist berdasarkan string UA saja.
- Jangan menyebarkan path privat sensitif sebagai mekanisme keamanan; enforce auth. Jangan blok crawl publik yang membutuhkan noindex terbaca.
- AC: parser/smoke test menguji URL eligible dan aturan per crawler; tidak ada disallow global tidak sengaja.

### FR-07 — Dynamic sitemap
- Sumber: static public approved routes + published catalog + approved SEO content via secure internal API. Tidak mengirim keyword master ke browser.
- Hanya URL canonical HTTPS, publik, eligible, 200; dedup, no parameter duplicates, no preview/guest invitations/checkout/admin/draft.
- `lastmod` hanya berubah ketika isi relevan berubah, bukan setiap request. Cache sesuai arsitektur existing, invalidasi saat publish/unpublish; jangan expose data privat ketika API upstream gagal.
- Jika tumbuh, gunakan sitemap index dan batas protokol 50.000 URL atau 50 MB uncompressed per sitemap. Jangan menghasilkan sitemap 304.319 keyword.
- AC: XML valid, semua URL sampel dan inventaris eligible terverifikasi; submit melalui GSC setelah deploy dan simpan hasil status.

### FR-08 — Mobile rendering & performance
- Konten inti (H1, deskripsi, harga, link katalog, detail template) server-rendered/prerendered jika arsitektur mendukung; tidak hilang pada viewport mobile.
- Audit `.mobile-home` dan `.desktop-home` bila masih ada; pertahankan visual, hindari DOM/H1/id duplikat yang tidak perlu, pastikan heading dan anchor unik dan accessible.
- Pertahankan coverflow 7/7, featured mobile max 3, bottom nav, lazy loading aset nonkritis, eager LCP image, preview on demand.
- Test mobile 320/390 px dan desktop 1440 px dengan JS on/off untuk konten publik inti, plus rendered Google live test. JS off bukan syarat seluruh interaksi berjalan.
- AC: konten utama tersedia, tidak blank/hydration error, navigasi dan fitur tidak regresi. Jangan menyembunyikan keyword dengan CSS.

### FR-09 — Vercel & HTTP reliability
- Audit production domain, DNS/TLS, redirects, deployment protection, system mitigations, app middleware, headers, rate limit dan logs.
- Filter host `temuaku.com`, bot name Googlebot/OAI-SearchBot/Bingbot dan denied requests. Periksa request Googlebot yang denied pada snapshot jika log masih tersedia; catat jika retention menghalangi.
- Allowed firewall != 200. Korelasikan status aplikasi, path, timestamp dan response actual; user-agent tiruan hanya smoke test, bukan bukti verified crawler.
- Jangan disable proteksi global atau bypass private routes; perubahan firewall hanya setelah root cause diketahui, review dan approval.
- AC: public eligible tidak diblokir secara tidak sengaja; private routes tetap protected. Rekam actual response dan evidence GSC.

### FR-10 — Brand entity dan AI search
- Konsisten nama `Temuaku`, URL `https://temuaku.com/`, logo/favicon, deskripsi dan kontak yang sudah diverifikasi.
- Homepage: Organization + WebSite JSON-LD dengan stable @id dan hubungan publisher. sameAs hanya akun resmi; logo URL nyata, crawlable. Jangan mengarang alamat, rating atau social account.
- About/FAQ/pricing menjelaskan layanan, fitur yang benar-benar tersedia dan mode order saat ini. Bila admin-assisted aktif, jangan mengklaim checkout/editor self-service sudah tersedia jika belum.
- Template detail: structured data sesuai tipe konten aktual, visible price, currency IDR dan ketersediaan bila memakai Product/Offer; jangan membuat review palsu. BreadcrumbList sesuai navigasi nyata.
- Audit crawler search access (Googlebot, OAI-SearchBot, Bingbot) dan kontrol snippet/AI relevan. Jangan menganggap GoogleOther traffic sebagai ranking atau citation.
- Laporkan AI Overview yang salah menganggap Temuaku sebagai typo melalui feedback Google. Simpan screenshot dan query sebagai baseline; retest query brand. Tidak ada schema atau llms.txt yang menjamin AI citation.
- AC: structured data valid dan sesuai konten, public source dapat diakses, brand identity konsisten; AI citation dipantau sebagai outcome eksternal.

### FR-11 — Nationwide SEO compatibility
- Keyword V3.1 tetap sebagai dataset riset internal, bukan konten tersembunyi atau meta keywords. Import terpisah jika belum ada, bukan syarat recovery.
- Cluster berdasarkan intent, alias/typo map ke canonical query/page; tidak membuat URL khusus typo.
- Prioritaskan halaman yang sudah ada; Bekasi/Wonosobo bisa jadi pilot jika kontennya bermanfaat dan tidak mengklaim lokasi kantor fiktif. Publish melalui quality gate dan review; tidak auto-publish seluruh 514 wilayah.
- AC: tidak terjadi scaled duplicate pages, orphan spam atau penambahan ukuran bundle client karena dataset.

### FR-12 — Automated SEO regression gate
- Gunakan test runner yang sudah ada; jika belum tersedia, usulkan script Node.js/TypeScript untuk GET, parse HTML/XML, dan Playwright hanya untuk rendered DOM. Tidak perlu layanan berbayar.
- Buat fixture policy per route, dengan expected HTTP, canonical, indexability, sitemap membership, privacy, dan redirect. Ambil katalog published secara server-side; jangan mengirim keyword master ke client.
- CI/staging: jalankan build, validasi public/private route, sitemap consistency, broken link, mobile render dan payment smoke test. Staging tetap protected/noindex; tes eligibility produksi dengan konfigurasi simulasi terisolasi, bukan membuka staging.
- Production smoke test setelah deploy berizin: GET URL publik prioritas, status/header/canonical, robots dan sitemap. Catat hasil dan rollback bila ada P0 regression.
- Simpan output JSON/CSV dan ringkasan Markdown; tidak mencatat token, signed URL, detail pelanggan atau response privat. Batasi concurrency dan request rate.
- AC: P0 FAIL menghentikan release; laporan jelas memisahkan technical eligibility dari keputusan indexing Google. Tidak ada deployment otomatis tanpa izin.

## 7. Reference implementation (illustrative, not drop-in)

Adapt nama route, API dan versi framework aktual; test response final. Hindari canonical global pada root.

```ts
// app/layout.tsx — example only
import type { Metadata } from 'next';
export const metadata: Metadata = {
  metadataBase: new URL('https://temuaku.com'),
  title: { default: 'Temuaku | Undangan Pernikahan Digital', template: '%s | Temuaku' },
  description: 'Platform undangan pernikahan digital Indonesia.',
};
```

```ts
// Eligible homepage or equivalent; canonical is specific to this route.
export const metadata = {
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
};
// Private/public-by-link invitation route group, in its own layout:
// export const metadata = { robots: { index: false, follow: false } };
// Still enforce authorization where privacy is required.
```

For robots/sitemap implementation use installed framework conventions; ensure no conflicting static files/route handlers. For dynamic template metadata, derive slug/title from published catalog server-side and return 404 for genuinely unavailable routes. Never cache customer invitation content publicly unless existing privacy policy explicitly permits that exact public content and lifecycle is enforced.

### Diagnostic commands (PowerShell / Windows)

```powershell
curl.exe -sS -D headers.txt -o home.html https://temuaku.com/
curl.exe -sS -L --max-redirs 5 -D redirect-headers.txt -o final.html https://temuaku.com/
curl.exe -sS -D robots-headers.txt https://temuaku.com/robots.txt
curl.exe -sS -D sitemap-headers.txt https://temuaku.com/sitemap.xml
curl.exe -sS -A "Googlebot" -D googlebot-headers.txt -o googlebot.html https://temuaku.com/
```

Inspect HTTP chain, response headers, canonical, robots meta, actual content and final URL. Do not share credentials; a spoofed UA cannot authenticate crawler identity. Repeat for actual exported public URL list, not private customer content. No load tests against production without approval.

## 8. Non-functional requirements

- Security: no auth bypass, no secret exposure, redact data, sanitize JSON-LD safely, no direct cross-DB connections.
- Performance: baseline and compare Lighthouse/production build; proposed good CWV targets p75 LCP <=2.5s, INP <=200ms, CLS <=0.1 where field data available; report lab vs field separately. Do not sacrifice existing functionality for score.
- Reliability: public routes fail with meaningful status on upstream errors rather than empty 200 shells; avoid caching transient 5xx; invalidate content changes.
- Cost: use existing infrastructure, no new paid service without approval.
- Accessibility: visible content, semantic links, correct labels, keyboard interaction preserved.

## 9. Acceptance test matrix

50 test cases, all initially NOT RUN. P0 failures block technical release; P1 unresolved issues require owner and accepted decision. N/A requires reason.

| ID | Priority | Test | Expected |
|---|---|---|---|
| IDX-01 | P0 | Export all five GSC groups | Actual URLs and coverage recorded; no guessed URLs |
| IDX-02 | P0 | Classify all 31 noindex entries | Intentional vs accidental documented |
| IDX-03 | P0 | Eligible noindex fix | No noindex meta/header in final response |
| IDX-04 | P0 | Private route access anonymously | No private data; auth enforced |
| IDX-05 | P0 | Published customer invitation | Accessible only as intended; noindex; absent sitemap |
| IDX-06 | P0 | Draft and private media | Unauthorized requests denied |
| IDX-07 | P1 | 7 discovered entries | Crawl/link/sitemap/status audit completed |
| IDX-08 | P1 | 4 crawled entries | Quality/duplication/rendering decisions documented |
| IDX-09 | P1 | Redirect entry | Correct target, no loop |
| IDX-10 | P0 | Homepage final GET | 200, correct host/content/canonical |
| IDX-11 | P0 | Public template detail GET | 200, unique content, self canonical if eligible |
| IDX-12 | P0 | Unpublished template | Not exposed as eligible public page |
| IDX-13 | P0 | robots.txt | 200, valid syntax, public crawl allowed |
| IDX-14 | P0 | sitemap.xml | 200, valid XML, canonical eligible only |
| IDX-15 | P0 | Sitemap privacy | No private or guest-specific URL |
| IDX-16 | P1 | Sitemap publish/unpublish | Cache invalidates and eligibility updates |
| IDX-17 | P1 | Sitemap lastmod | Actual relevant changes only |
| IDX-18 | P0 | Meta inheritance | No accidental global noindex or homepage canonical |
| IDX-19 | P1 | Titles/descriptions | Unique factual metadata on priority pages |
| IDX-20 | P1 | Internal linking | Crawlable href, no priority orphan page |
| IDX-21 | P0 | Mobile render | Main content available, no blank screen |
| IDX-22 | P1 | Raw HTML/public content | Essential text/link available without user interaction |
| IDX-23 | P1 | Duplicate IDs/layout | No ambiguous anchors; visual design preserved |
| IDX-24 | P0 | Vercel crawler access | No unintended block on tested public URLs |
| IDX-25 | P1 | Denied Googlebot request | Path/reason found or evidence retention blocker logged |
| IDX-26 | P0 | Staging deployment | Not indexable; protected |
| IDX-27 | P1 | JSON-LD validation | Organization/WebSite factual and valid |
| IDX-28 | P1 | Brand name/OG/favicon | Consistent with real official identity |
| IDX-29 | P0 | SEO keyword dataset | No mass injection or auto-generated duplicate pages |
| IDX-30 | P0 | Template collection | Exactly 7 items and 7 slides; mobile featured max 3 |
| IDX-31 | P0 | WhatsApp/manual order & payment | Existing active service flow preserved |
| IDX-32 | P0 | Admin/User isolation | API boundaries and permissions preserved |
| IDX-33 | P1 | Performance regression | Before/after recorded; regressions investigated |
| IDX-34 | P1 | GSC Test Live URL | Eligible priority URL accessible, results stored |
| IDX-35 | P1 | GSC request/validate | Submit only applicable fixed URLs; record status |
| IDX-36 | P1 | AI search checks | Query, date, source/result logged; no fabricated citations |
| IDX-37 | P0 | Build / lint / typecheck | Existing commands pass or blockers documented |
| IDX-38 | P0 | No soft-404/empty shell | Invalid routes proper status; eligible routes actual content |
| IDX-39 | P0 | Audit 2 reported 404 URLs | Each has actual GET, route intent and decision |
| IDX-40 | P0 | Removed URL without replacement | Genuine 404/410; no unrelated redirect; absent sitemap |
| IDX-41 | P0 | Active URL incorrectly 404 | Correct route/data restored, final 200 and appropriate metadata |
| IDX-42 | P1 | Moved URL with equivalent destination | 301/308, relevant destination; links updated |
| IDX-43 | P0 | Upstream temporary failure | No permanent false 404, no empty 200, no unsafe cache |
| IDX-44 | P0 | Broken internal links and sitemap | Zero invalid URLs in tested inventory |
| IDX-45 | P0 | Noindex delta investigation | Route groups and deployment evidence; historical limits logged |
| IDX-46 | P0 | SEO route policy regression | Public eligible and private exclusions pass in production-equivalent test |
| IDX-47 | P0 | SEO landing draft/publish transition | Only approved eligible URLs in sitemap; correct cache invalidation |
| IDX-48 | P1 | GSC report history and validation | Dates, counts, existing redirect validation and new evidence recorded |
| IDX-49 | P0 | CI SEO gate negative test | Intentional fixture violation fails gate; no production mutation |
| IDX-50 | P0 | Production smoke and rollback plan | Eligible routes still accessible; privacy and order flows preserved |

## 10. Rollout and Search Console operations

Phase A — P0 baseline, export lima kategori, audit lonjakan noindex dan dua 404, privacy/HTTP/robots/sitemap audit. Phase B — targeted corrections and P1 content/link/brand improvements. Phase C — staging QA then approved production deployment, verify public GET/headers/render and GSC live. Phase D — submit sitemap and applicable Request Indexing for priority fixed URLs; Validate Fix only for actual corrected issue classes where relevant. Do not repeatedly request same URL or request deliberately excluded URLs. Phase E — monitor actual crawl/index changes and Search performance by device.

Untuk redirect, validasi sudah dimulai menurut screenshot; cek hasil dan jangan restart tanpa kebutuhan. Jangan menekan Validate Fix untuk pengecualian yang sengaja dipertahankan.

Manual GSC steps: select correct property, inspect each affected URL, compare indexed and live result, inspect screenshot/HTML, check sitemap status and Google-selected canonical where available, submit appropriate validation after fixes. If no access/export available, mark BLOCKED and supply manual instructions.

Rollback: revert deployment or specific metadata/robots/sitemap change if public routes unexpectedly noindex, private URLs leak, redirects break, or checkout regressions occur. Re-run P0 checks immediately. Avoid restoring stale cached sitemap when it exposes private or unpublished content.

## 11. Monitoring and KPIs

| Metric | Baseline | Target / interpretation |
|---|---|---|
| Non-indexed by category | 31/2/7/4/1 | Track eligible separately from intentional exclusions |
| URL audit coverage | 0 verified individually in this PRD | 45/45 if export complete; otherwise report coverage |
| Eligible technical pass rate | Unknown | 100% of tested inventory |
| Eligible URLs indexed | Unknown | Track count and ratio over time; no guarantee |
| Sitemap invalid entries | Unknown | 0 |
| Broken internal links | Unknown | 0 in tested inventory |
| Reported 404 | 2 | All classified; legitimate 404 may remain |
| Accidental noindex after release | Unknown | 0 on eligible tested routes |
| Public accidental noindex | Unknown | 0 in tested inventory |
| Private URL leakage | Unknown | 0 |
| Crawler allowed | 445/446 historical snapshot | Investigate unintended denial, no blind bypass |
| Organic impressions/clicks | Unknown | GSC actual data, split brand/non-brand and mobile/desktop |
| AI brand recognition | Prior screenshot incorrect | Track fixed query set and factual accuracy |

Suggested review cadence: after deployment, then day 7, 14 and 28 or when GSC validation changes. This is an operational schedule recommendation, not an automated task or guaranteed indexing timeline. Track brand queries `temuaku.com`, `temuaku undangan digital`, `apa itu temuaku.com`, and relevant Bekasi/Wonosobo intent queries. Record country/language/device/date and avoid assuming identical personalized results.

## 12. Deliverables and release gate

```text
docs/seo/
  Temuaku-SEO-Indexing-Recovery-PRD-v4.1.md
  indexing-audit.csv
  route-indexing-policy.md
  technical-seo-before-after.md
  gsc-validation-report.md
  test-results.md
  indexing-category-diff.csv
  seo-regression-results.json
  release-and-rollback.md
```

Developer must deliver actual affected URL list, root cause per URL, changed files/commits, evidence before/after, test matrix PASS/FAIL/BLOCKED/NOT RUN/N/A, manual GSC steps and technical GO/NO-GO. GO requires P0 pass, no privacy/payment regression and known scope coverage or explicit accepted limitation. External Google indexing pending is reported separately; do not fabricate index coverage, ranking or AI citations. No production deployment, firewall changes, payment or irreversible modifications without authorization.

## 13. AI coding agent implementation prompt

Act as a Senior Technical SEO Engineer and Next.js QA Engineer. Read this PRD and existing Temuaku architecture/SEO PRDs. Inspect repository and installed framework version. Export or request actual GSC URLs for the 31 noindex, 2 not-found, 7 discovered-not-indexed, 4 crawled-not-indexed, and 1 redirected entries. Build evidence registry first. Classify expected indexing policy per URL. Fix only verified root causes: metadata inheritance, X-Robots-Tag, robots.txt, sitemap, canonical, redirects, rendering, internal links, duplicate or thin content and HTTP failures. Review Vercel crawler logs without disabling security. Strengthen brand entity and factual public content. Keep intentionally excluded pages excluded and preserve auth, customer privacy, separate databases, active order/payment modes, mobile navigation and exactly seven coverflow items/slides. Do not inject the keyword database into HTML or generate doorway pages. Audit deployment differences and classify 404s; add automated SEO regression gate. Run all 50 applicable acceptance tests with evidence. Report actual results and unresolved blockers; do not promise Google indexing or AI citations. Do not deploy without approval.

## 14. Official technical references

- Google Search Console Page indexing report: https://support.google.com/webmasters/answer/7440203
- URL inspection troubleshooting: https://support.google.com/webmasters/answer/12482179
- Google technical requirements: https://developers.google.com/search/docs/essentials/technical
- Google HTTP crawl status: https://developers.google.com/crawling/docs/troubleshooting/http-status-codes
- Google crawl error troubleshooting: https://developers.google.com/search/docs/crawling-indexing/troubleshoot-crawling-errors
- Google noindex: https://developers.google.com/search/docs/crawling-indexing/block-indexing
- JavaScript SEO: https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics
- Sitemap overview: https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview
- Google crawling/indexing FAQ: https://developers.google.com/search/help/crawling-index-faq
- Google generative AI controls: https://developers.google.com/search/docs/fundamentals/gen-ai-controls
- Next.js generateMetadata: https://nextjs.org/docs/app/api-reference/functions/generate-metadata
- Next.js robots: https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots
- Next.js sitemap: https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap

**Limitations:** This document is grounded in user-provided screenshots and official guidance. Actual URL exports, repository, live HTTP responses, firewall denial reason, and GSC account were not inspected. Route names, technical thresholds, file organization and review cadence are proposed. Implementation and test execution are not yet performed.
