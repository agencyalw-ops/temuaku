// Local pages (SEO PRD V3.1 §8). A page goes live only when its status is PUBLISHED and it passes publishable():
// genuine local material written or approved by the owner, at least one piece of evidence (a source for a local
// custom, a customer's consent for a story, a partner agreement), and a named reviewer. Drafts answer 404 in
// production and are left out of the sitemap and /wilayah links; `next dev` shows them for review with noindex.
// Never publish a page that only swaps the region name, invents an office, reviews or local prices.

export const statuses = ["DRAFT", "REVIEW", "APPROVED", "PUBLISHED", "ARCHIVED"];
export const placeholder = "MENUNGGU TEKS DARI PEMILIK";

export const localPages = [
  {
    // Kota Bekasi (3275) or Kabupaten Bekasi (3216)? The PRD says "Bekasi"; the owner decides which page this is.
    regencyCode: "3275",
    status: "DRAFT",
    title: "Undangan Pernikahan Digital Bekasi",
    h1: "Undangan digital untuk pernikahan di Bekasi",
    description: "Pilih desain undangan pernikahan digital untuk acara di Bekasi. Personalisasikan detail acara dan bagikan tautan undangan bersama Temuaku.",
    sections: [{ heading: "Panduan setempat", paragraphs: [placeholder] }],
    evidence: [],
    reviewedBy: "",
    reviewedAt: "",
  },
  {
    regencyCode: "3307",
    status: "DRAFT",
    title: "Undangan Pernikahan Digital Wonosobo",
    h1: "Undangan digital untuk pernikahan di Wonosobo",
    description: "Pilih desain undangan pernikahan digital untuk acara di Wonosobo. Personalisasikan detail acara dan bagikan tautan undangan bersama Temuaku.",
    sections: [{ heading: "Panduan setempat", paragraphs: [placeholder] }],
    evidence: [],
    reviewedBy: "",
    reviewedAt: "",
  },
];

// Problems that block publication; an empty list means the page may go live.
export function publishProblems(page) {
  const problems = [];
  if (!statuses.includes(page.status)) problems.push("status tidak dikenal");
  if (!page.title || !page.h1 || !page.description) problems.push("judul, H1 dan deskripsi wajib");
  const text = page.sections.flatMap((section) => section.paragraphs).join(" ");
  if (!page.sections.length || !text.trim()) problems.push("isi lokal kosong");
  if (text.includes(placeholder)) problems.push("masih berisi placeholder");
  if (!page.evidence.length) problems.push("belum ada bukti/sumber lokal");
  if (!page.reviewedBy || !page.reviewedAt) problems.push("belum direview");
  return problems;
}

export function publishable(page) {
  return page.status === "PUBLISHED" && publishProblems(page).length === 0;
}
