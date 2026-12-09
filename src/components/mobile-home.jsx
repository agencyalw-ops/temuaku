import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, CirclePlay, Eye, Palette, PencilLine, Save } from "lucide-react";
import { CollectionSection, EmotionalStatement, FinalCTA, HowItWorks } from "./landing-sections";
import { MobileFeaturedSection, MobileFeaturedSkeleton } from "./mobile-featured";
import { blankImage } from "@/lib/demo-assets";

const benefits = [
  { label: "Pilihan desain", icon: Palette },
  { label: "Mudah diedit", icon: PencilLine },
  { label: "Pratinjau langsung", icon: Eye },
  { label: "Simpan draf", icon: Save },
];

export function MobileHome() {
  return (
    <div className="mobile-home">
      <section className="mobile-hero" aria-labelledby="mobile-hero-title">
        {/* The LCP image of the mobile home (Performance PRD v2.0 §11.1): an <img> in the server HTML with high fetch
            priority instead of a CSS background found late. Desktop gets a 1×1 source and never downloads it. */}
        <picture className="mobile-hero__photo">
          <source media="(min-width: 768px)" srcSet={blankImage} />
          <img src="/images/mobile-wedding-couple.webp" alt="Pasangan pengantin di taman" width={960} height={640} fetchPriority="high" decoding="async" />
        </picture>
        <div className="shell mobile-hero__copy">
          <p className="eyebrow">Undangan pernikahan digital</p>
          <h1 id="mobile-hero-title">Rayakan Cinta Kalian dengan <em>Undangan Digital</em></h1>
          <p>Buat undangan pernikahan online yang elegan, interaktif, dan mudah dibagikan.</p>
          <div className="mobile-hero__actions">
            <Link href="/template" className="button button--forest">Lihat Template <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link href="#cara-kerja-mobile" className="button button--outline"><CirclePlay size={17} aria-hidden="true" /> Cara Kerja</Link>
          </div>
        </div>
      </section>
      <ul className="shell mobile-benefits" aria-label="Fitur undangan digital">
        {benefits.map(({ label, icon: Icon }) => (
          <li key={label}><Icon size={25} strokeWidth={1.65} aria-hidden="true" />{label}</li>
        ))}
      </ul>
      <CollectionSection id="koleksi-mobile" showSample />
      <Suspense fallback={<MobileFeaturedSkeleton />}>
        <MobileFeaturedSection />
      </Suspense>
      <EmotionalStatement />
      <HowItWorks id="cara-kerja-mobile" />
      <FinalCTA />
    </div>
  );
}
