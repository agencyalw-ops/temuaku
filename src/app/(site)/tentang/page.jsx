import { FinalCTA, HowItWorks } from "@/components/landing-sections";
import { company, companyAddress, companyJsonLd } from "@/lib/company";

export const metadata = { title: "Tentang Kami" };

export default function AboutPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(companyJsonLd).replace(/</g, "\\u003c") }} />
      <section className="shell text-page">
        <p className="eyebrow">Temuaku Studio</p>
        <h1 className="serif-heading">Tentang Temuaku</h1>
        <p>Temuaku membantu kalian menyusun undangan pernikahan digital dengan sentuhan pribadi. Pilih desain, tulis detail acara, dan lihat bagaimana undangan kalian akan tampil bagi para tamu.</p>
        <div id="kontak" className="company-contact">
          <h2>Hubungi kami</h2>
          <dl>
            <div><dt>Email</dt><dd><a href={`mailto:${company.email}`}>{company.email}</a></dd></div>
            <div><dt>Telepon / WhatsApp</dt><dd><a href={company.whatsappUrl} target="_blank" rel="noopener noreferrer">{company.phone}</a></dd></div>
            <div><dt>Alamat</dt><dd>{companyAddress}</dd></div>
          </dl>
        </div>
      </section>
      <HowItWorks />
      <FinalCTA />
    </>
  );
}
