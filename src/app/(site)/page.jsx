import { connection } from "next/server";
import { Suspense } from "react";
import { CategoryStrip, CollectionSection, EditorialStatement, EmotionalStatement, FinalCTA, HowItWorks, WeddingHero } from "@/components/landing-sections";
import { MobileHome } from "@/components/mobile-home";
import { HomeCatalog } from "@/components/template-catalog";
import { getCategories, getTemplates } from "@/lib/catalog";
import { toTemplateCard } from "@/lib/templates";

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
      <MobileHome />
      <div className="desktop-home">
        <WeddingHero />
        <EditorialStatement />
        <CategoryStrip />
        <CollectionSection />
        <EmotionalStatement />
        <Suspense fallback={<p className="shell catalog-section" role="status">Memuat template…</p>}>
          <LatestTemplates />
        </Suspense>
        <HowItWorks />
        <FinalCTA />
      </div>
    </>
  );
}
