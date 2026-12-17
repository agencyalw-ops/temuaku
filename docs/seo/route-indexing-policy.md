# Kebijakan indeks per route (SEO PRD v4.1 §5)

Sumber yang berlaku adalah `scripts/seo/indexing-policy.mjs`. Audit (`npm run seo:audit`) dan tes (`npm test`) membaca file itu.

| Route | Kebijakan | Status HTTP | Sitemap | Sumber |
|---|---|---|---|---|
| `/` | index | 200 | ya | `src/app/(site)/page.jsx` |
| `/template`, `/template?halaman=N` | index, canonical ke dirinya sendiri | 200 | hanya `/template` | `src/app/(site)/template/page.jsx` |
| `/template?q=…`, `kategori`, `urut`, `favorit`, `filter` | noindex, follow (sengaja) | 200 | tidak | idem |
| `/template/{slug}` yang terbit | index, punya Product/Offer dan Breadcrumb | 200 | ya | `src/app/(site)/template/[slug]/page.jsx` |
| `/template/{slug}` yang tidak dikenal atau dihapus | crawler mendapat 404; browser mendapat halaman 404 noindex | 404 | tidak | `generateMetadata` → `notFound()` + `htmlLimitedBots` |
| `/template/{slug}/preview`, `/coba` | noindex (sengaja: demo dan editor coba) | 200 | tidak | `src/app/(preview)/…` |
| `/faq`, `/tentang`, `/wilayah` | index | 200 | ya | `src/app/(site)/…` |
| `/privasi`, `/syarat` | noindex, follow (sengaja: teks masih placeholder) | 200 | tidak | sampai pemilik menerbitkan teks resmi |
| `/wilayah/{provinsi}/{kota}` | index hanya jika lolos review (PUBLISHED); draft 404 | 200 atau 404 | hanya yang terbit | `src/content/wilayah/pages.mjs` |
| `/masuk`, `/daftar`, `/checkout`, `/dashboard`, `/pesanan/*`, `/refund/*`, `/undangan/*`, `/editor/*` | noindex; data hanya muncul setelah login | 200 (shell tanpa data) | tidak | metadata per halaman |
| `/{slug}` undangan pelanggan | noindex, nofollow, noimageindex (X-Robots-Tag dari backend) | 200 bila aktif | tidak | admin `engine/render.mjs` |
| Deployment preview/staging | robots `Disallow: /` dan noindex global | — | — | `indexable` di `src/lib/seo.js` |
| `http://`, `www.` | 308 ke `https://temuaku.com` | 308 | tidak | Vercel |

Catatan:
- `robots.txt` mengizinkan semua crawler pencarian dan memblokir GPTBot (training). OAI-SearchBot diizinkan.
- Noindex bukan pengaman data. Halaman akun dan undangan dilindungi oleh login atau link rahasia, bukan oleh robots.
- Crawler yang ada di `htmlLimitedBots` (`next.config.ts`) menerima metadata di `<head>`. Daftar ini berisi daftar bawaan Next, ditambah Googlebot, OAI-SearchBot, ChatGPT-User, PerplexityBot dan Claude.
