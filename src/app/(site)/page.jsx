import { CategoryStrip, CollectionSection, EditorialStatement, EmotionalStatement, FinalCTA, HowItWorks, WeddingHero } from "@/components/landing-sections";
import { MobileHome } from "@/components/mobile-home";
import { TemplateCatalog } from "@/components/template-catalog";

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
        <TemplateCatalog compact />
        <HowItWorks />
        <FinalCTA />
      </div>
    </>
  );
}
