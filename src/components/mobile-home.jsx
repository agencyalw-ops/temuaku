import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, CirclePlay, Eye, Palette, PencilLine, Save } from "lucide-react";
import { CollectionSection, EmotionalStatement, FinalCTA, HowItWorks } from "./landing-sections";
import { MobileFeaturedSection, MobileFeaturedSkeleton } from "./mobile-featured";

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
        <div className="mobile-hero__photo" role="img" aria-label="Pasangan pengantin di taman" />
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
