import type { Metadata } from "next";
import { Manrope, Noto_Sans_Arabic, Sora } from "next/font/google";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });
const sora = Sora({ subsets: ["latin"], variable: "--font-sora" });
const notoArabic = Noto_Sans_Arabic({ subsets: ["arabic"], variable: "--font-noto-arabic" });

export const metadata: Metadata = {
  title: "Loopd",
  description: "Event photos and videos",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${manrope.variable} ${sora.variable} ${notoArabic.variable} h-full`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
