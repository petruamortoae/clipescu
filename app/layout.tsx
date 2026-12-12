import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import { DemoRibbon } from "@/components/ui/demo-ribbon";
import { MotionProvider } from "@/components/ui/motion-provider";
import { PointerEffects } from "@/components/ui/pointer-effects";
import { Toaster } from "@/components/ui/toast";
import "./globals.css";

// latin-ext carries the Romanian diacritics (ă, ș, ț).
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: { default: "Clipescu", template: "%s | Clipescu" },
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
