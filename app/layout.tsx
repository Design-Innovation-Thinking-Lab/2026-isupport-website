import type { Metadata, Viewport } from "next";
import { Outfit, Noto_Sans_TC } from "next/font/google";
import { GoogleAnalytics } from "@next/third-parties/google";
import GaClickTracker from "@/components/analytics/GaClickTracker";
import "./globals.css";

// Outfit: Latin decorative font (numbers, English labels)
const outfit = Outfit({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-outfit",
});

// Noto Sans TC: CJK font, self-hosted via next/font. The CSS carries unicode-range slices for
// Chinese glyphs, so only the slices a page uses are downloaded. display "swap" (not "optional"):
// with "optional" a slow first load kept the whole page on the system font (researcher 11/18
// chose to show Noto Sans TC as in the prototype, accepting a brief font swap).
const notoSansTC = Noto_Sans_TC({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-noto-sans-tc",
  preload: false,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    template: "%s | TW iSupport",
    default: "TW iSupport — 失智照顧幫幫我",
  },
  description:
    "TW iSupport 是 WHO 認可的失智症照顧者線上學習與心理支持系統，由台北醫學大學在地化，提供照顧知識、技巧與情感支持。",
  metadataBase: new URL(
    process.env.NEXTAUTH_URL ?? "http://localhost:3000"
  ),
  openGraph: {
    type: "website",
    locale: "zh_TW",
    siteName: "TW iSupport",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-TW" className={`${outfit.variable} ${notoSansTC.variable}`} data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://i.ytimg.com" crossOrigin="anonymous" />
      </head>
      <body>
        {children}
        {process.env.NEXT_PUBLIC_GA_ID && <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />}
        {process.env.NEXT_PUBLIC_GA_ID && <GaClickTracker />}
      </body>
    </html>
  );
}
