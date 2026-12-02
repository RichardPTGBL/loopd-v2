import type { Metadata } from "next";
import { Montserrat, Noto_Sans_Arabic } from "next/font/google";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
});

const notoArabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  variable: "--font-noto-arabic",
});

export const metadata: Metadata = {
  title: "Loopd",
  description: "Event photos and videos",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${montserrat.variable} ${notoArabic.variable} h-full`}>
      <body className="min-h-full font-sans [dir=rtl]:font-[family-name:var(--font-noto-arabic)]">{children}</body>
    </html>
  );
}
