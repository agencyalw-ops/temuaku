// Temuaku's public company details: the single source for the footer, the About page and structured data.
export const company = {
  name: "Temuaku",
  url: "https://temuaku.com",
  email: "temuakuofficial@gmail.com",
  phone: "0857-1627-5034",
  phoneE164: "+6285716275034",
  whatsappUrl: "https://wa.me/6285716275034",
  address: {
    locality: "Jatiasih",
    city: "Kota Bekasi",
    region: "Jawa Barat",
    country: "ID",
  },
};

export const companyAddress = `${company.address.locality}, ${company.address.city}, ${company.address.region}`;

export const companyJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  // Stable id so WebSite.publisher and other pages point at the same entity (SEO PRD v4.1 FR-10). No sameAs until
  // the owner confirms the official social accounts.
  "@id": `${company.url}/#organization`,
  name: company.name,
  url: company.url,
  logo: `${company.url}/icon.svg`,
  email: company.email,
  telephone: company.phoneE164,
  address: {
    "@type": "PostalAddress",
    addressLocality: `${company.address.locality}, ${company.address.city}`,
    addressRegion: company.address.region,
    addressCountry: company.address.country,
  },
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer service",
    email: company.email,
    telephone: company.phoneE164,
    availableLanguage: ["id"],
  },
};
