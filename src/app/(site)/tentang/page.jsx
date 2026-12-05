import { FinalCTA, HowItWorks } from "@/components/landing-sections";

export const metadata = { title: "Tentang Kami" };

export default function AboutPage() {
  return (
    <>
      <section className="shell text-page">
        <p className="eyebrow">Temuaku Studio</p>
        <h1 className="serif-heading">Tentang Temuaku</h1>
        <p>Temuaku membantu kalian menyusun undangan pernikahan digital dengan sentuhan pribadi. Pilih desain, tulis detail acara, dan lihat bagaimana undangan kalian akan tampil bagi para tamu.</p>
      </section>
      <HowItWorks />
      <FinalCTA />
    </>
  );
}
