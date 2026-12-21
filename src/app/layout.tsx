import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { GlobalHeader } from "@/components/GlobalHeader";
import { GlobalFooter } from "@/components/GlobalFooter";
import { SITE_URL, ROBOTS_META } from "@/lib/site";
import { PINYIN_BOOT_SCRIPT } from "@/components/hsk/pinyin-pref";
import { PACK_IN } from "@/lib/hsk/bundle";

// RR-400: Inter only (latin). Chinese text falls through to the system Simplified-Chinese fonts in --font-zh (globals.css).
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AlmiChinese | HSK 3.0 Practice, Levels 1 to 6 and 7-9",
    template: "%s · AlmiChinese",
  },
  description:
    `Practice for the new HSK 3.0 Chinese test, officially launched worldwide on 13 December 2026: HSK 1 to 6 and the HSK 7-9 paper, with listening, reading, writing, speaking and translation. Exam facts from CTI's own site.${PACK_IN ? "" : " Practice questions are coming."} Part of the AlmiWorld family. Not affiliated with CTI.`,
  applicationName: "AlmiChinese",
  authors: [{ name: "AlmiWorld" }],
  keywords: ["HSK 3.0", "new HSK", "HSK practice", "HSK 7-9", "HSK Speaking Test", "Chinese proficiency test", "AlmiChinese", "AlmiWorld"],
  openGraph: {
    title: "AlmiChinese — HSK 3.0 practice",
    description: "Practice for HSK 3.0: HSK 1 to 6 and the HSK 7-9 paper. Exam facts from CTI's own site, with sources.",
    url: SITE_URL,
    siteName: "AlmiChinese",
    type: "website",
    locale: "en_US",
  },
  twitter: { card: "summary_large_image", title: "AlmiChinese — HSK 3.0 practice", description: "HSK 1 to 6 and HSK 7-9, with exam facts from CTI's own site." },
  robots: ROBOTS_META,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Reads the learner's pinyin choice before the first paint, so pinyin never flashes on and off. */}
        <script dangerouslySetInnerHTML={{ __html: PINYIN_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <GlobalHeader />
        <div className="flex flex-1 flex-col">{children}</div>
        <GlobalFooter />
      </body>
    </html>
  );
}
