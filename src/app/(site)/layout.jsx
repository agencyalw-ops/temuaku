import { Navbar } from "@/components/site-navigation";
import { Footer } from "@/components/footer";

export default function SiteLayout({ children }) {
  return (
    <>
      <a className="skip-link" href="#main-content">Lewati ke konten</a>
      <Navbar />
      <main id="main-content">{children}</main>
      <Footer />
    </>
  );
}
