import Image from "next/image";
import Link from "next/link";
import { Globe2, LayoutTemplate, PenLine } from "lucide-react";
import { DEMO_WEDDING_IMAGE } from "@/lib/demo-assets";
import { templates } from "@/lib/templates";
import { CoverflowGallery } from "./coverflow-gallery";
import { HeroMotion, Reveal } from "./editorial-motion";
import { Wordmark } from "./site-navigation";

export function WeddingHero() {
  return (
    <HeroMotion>
      <Image src={DEMO_WEDDING_IMAGE.src} alt={DEMO_WEDDING_IMAGE.alt} fill preload unoptimized />
    </HeroMotion>
  );
}

export function EditorialStatement() {
  return (
    <section className="editorial-statement">
      <div className="shell editorial-statement__layout">
        <h1 className="display editorial-title">Rayakan Momen<span>Spesialmu.</span></h1>
        <div className="editorial-statement__copy">
          <p>Undangan bukan sekadar informasi. Ini tentang bagaimana sebuah cerita dimulai.</p>
          <Link href="#collection" className="button button--forest">Explore</Link>
        </div>
      </div>
    </section>
  );
}

export function CategoryStrip() {
  return (
    <div className="category-strip">
      <div className="shell">
        <ul aria-label="Kategori perayaan">
          <li><Link href="/template"><span className="category-strip__index">01 /</span> Wedding</Link></li>
          <li><span><span className="category-strip__index">02 /</span> Engagement</span></li>
          <li><span><span className="category-strip__index">03 /</span> Celebration</span></li>
        </ul>
      </div>
    </div>
  );
}

export function CollectionSection({ id = "collection", showSample = false }) {
  return (
    <section id={id} className="collection-section" aria-labelledby={`${id}-title`}>
      <div className="shell">
        <div className="collection-heading">
          <Wordmark light link={false} />
          <h2 id={`${id}-title`} className="display">The Collection.</h2>
          <p>Volume 01 — Wedding invitations</p>
        </div>
        <CoverflowGallery templates={templates} showSample={showSample} />
      </div>
    </section>
  );
}

export function EmotionalStatement() {
  return (
    <section className="emotional-statement">
      <Reveal className="shell">
        <h2 className="display">Not just an invitation.</h2>
        <p>It&apos;s the beginning of something beautiful.</p>
      </Reveal>
    </section>
  );
}

const steps = [
  { title: "Pilih Template", icon: LayoutTemplate, copy: "Jelajahi koleksi dan pilih desain yang cocok dengan suasana hari kalian." },
  { title: "Personalisasi", icon: PenLine, copy: "Isi nama, tanggal, dan lokasi acara, lalu tambahkan foto serta musik pilihan." },
  { title: "Publikasikan", icon: Globe2, copy: "Bagikan tautan undangan kepada orang-orang yang ingin kalian ajak merayakan." },
];

export function HowItWorks({ id = "cara-kerja" }) {
  return (
    <section id={id} className="how-section">
      <Reveal className="shell">
        <h2 className="serif-heading">Three simple steps.</h2>
        <ol className="step-list">
          {steps.map(({ title, icon: Icon, copy }, index) => (
            <li key={title}>
              <div className="step-index"><span>{String(index + 1).padStart(2, "0")}</span><Icon size={23} strokeWidth={1.55} aria-hidden="true" /></div>
              <h3>{title}</h3><p>{copy}</p>
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  );
}

export function FinalCTA() {
  return (
    <section className="final-cta">
      <div className="shell final-cta__layout">
        <h2 className="display">Your story<span>starts here.</span></h2>
        <div>
          <p>Buat undangan pernikahan yang menceritakan kisah kalian.</p>
          <Link href="/template" className="button button--orange">Mulai Sekarang</Link>
        </div>
      </div>
    </section>
  );
}
