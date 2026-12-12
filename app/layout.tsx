import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import { DemoRibbon } from "@/components/ui/demo-ribbon";
import { MotionProvider } from "@/components/ui/motion-provider";
import { PointerEffects } from "@/components/ui/pointer-effects";
import { Toaster } from "@/components/ui/toast";
import { siteUrl } from "./site-url";
import "./globals.css";

// latin-ext carries the Romanian diacritics (ă, ș, ț).
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin", "latin-ext"] });

const description = "Fă clipuri scurte cu artiști și postează-le pe TikTok, Reels sau Shorts. Câștigi din vizualizări verificate și strângi puncte pentru recompense.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Clipescu", template: "%s | Clipescu" },
  description,
  // The image comes from app/opengraph-image.tsx, for every page that does not set its own
  // openGraph. No title or description here: each page's own are used for the share card.
  openGraph: { type: "website", locale: "ro_RO", siteName: "Clipescu" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#0b0b0f" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${outfit.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <DemoRibbon />
        <MotionProvider>{children}</MotionProvider>
        <PointerEffects />
        <Toaster />
      </body>
    </html>
  );
}
