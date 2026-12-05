import type { Metadata, Viewport } from "next";
import { Bagel_Fat_One, Caveat, DM_Sans, Instrument_Serif } from "next/font/google";
import { SwRegister } from "@/components/sw-register";
import "./globals.css";

const bagel = Bagel_Fat_One({ weight: "400", subsets: ["latin"], variable: "--font-bagel", display: "swap" });
const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat", display: "swap" });
const dm = DM_Sans({ subsets: ["latin"], variable: "--font-dm", display: "swap" });
const instrument = Instrument_Serif({ weight: "400", style: ["normal", "italic"], subsets: ["latin"], variable: "--font-instrument", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Besties Match Club ♡", template: "%s · Besties Match Club" },
  description: "How well do we really know each other? O clube secreto de cinco melhores amigas.",
  applicationName: "Besties Match Club",
  appleWebApp: { capable: true, title: "Besties", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFF8F2",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${bagel.variable} ${caveat.variable} ${dm.variable} ${instrument.variable}`}>
      <body>
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
