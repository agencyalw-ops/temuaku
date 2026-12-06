import localFont from "next/font/local";
import "./globals.css";
import "./mobile.css";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";

const anton = localFont({
  src: "../../node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2",
  variable: "--font-display",
  display: "swap",
});
const playfair = localFont({
  src: [
    { path: "../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2", weight: "400 900", style: "normal" },
    { path: "../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-italic.woff2", weight: "400 900", style: "italic" },
  ],
  variable: "--font-editorial",
  display: "swap",
});
const jakarta = localFont({
  src: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--font-body",
  display: "swap",
});

export const metadata = {
  title: { default: "Temuaku — Undangan Pernikahan Digital", template: "%s | Temuaku" },
  description: "Rayakan momen spesialmu dengan undangan pernikahan digital dari Temuaku Studio.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" data-scroll-behavior="smooth" className={`${anton.variable} ${playfair.variable} ${jakarta.variable} antialiased`}>
      <body>{children}<MobileBottomNav /></body>
    </html>
  );
}
