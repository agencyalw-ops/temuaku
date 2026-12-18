import { connection } from "next/server";
import { Suspense } from "react";
import { CategoryStrip, CollectionSection, EditorialStatement, EmotionalStatement, FinalCTA, HowItWorks, WeddingHero } from "@/components/landing-sections";
import { MobileHome } from "@/components/mobile-home";
import { HomeCatalog } from "@/components/template-catalog";
import { getCategories, getTemplates } from "@/lib/catalog";
import { companyJsonLd } from "@/lib/company";
import { jsonLd, pageMetadata, siteDescription, siteTitle, siteUrl } from "@/lib/seo";
import { toTemplateCard } from "@/lib/templates";
import { TemplateGridSkeleton } from "@/components/skeletons";

export const metadata = pageMetadata({ absoluteTitle: siteTitle, description: siteDescription, path: "/" });

const homeJsonLd = [
  companyJsonLd,
  {
    "@context": "https://schema.org", "@type": "WebSite", "@id": `${siteUrl}/#website`, name: "Temuaku", url: siteUrl + "/",
    inLanguage: "id-ID", description: siteDescription, publisher: { "@id": companyJsonLd["@id"] },
  },
];

async function LatestTemplates() {
  await connection();
  let loaded = null;
  try {
    const [list, categories] = await Promise.all([getTemplates({ limit: 12, sort: "newest" }), getCategories()]);
    loaded = { templates: list.data.map(toTemplateCard), categories };
  } catch {
    // Shown as "unavailable" below; never replaced by mock data.
  }
  return loaded ? <HomeCatalog {...loaded} /> : <HomeCatalog templates={[]} categories={[]} unavailable />;
}

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(homeJsonLd)} />
      <MobileHome />
      <div className="desktop-home">
        <WeddingHero />
        <EditorialStatement />
        <CategoryStrip />
        <CollectionSection />
        <EmotionalStatement />
        <Suspense fallback={<TemplateGridSkeleton />}>
          <LatestTemplates />
        </Suspense>
        <HowItWorks />
        <FinalCTA />
      </div>
    </>
  );
}
