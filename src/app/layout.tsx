import type { Metadata, Viewport } from "next";
import { Exo_2, Michroma, Oxanium } from "next/font/google";
import { BootIntro } from "@/components/site/BootIntro";
import "./globals.css";

// Licensed faces (Blanka, TT Rqnd Pro Ultrawide, Neo Tech Pro) are Canva-only and
// were not supplied as web fonts. Free stand-ins, self-hosted by next/font:
const blanka = Oxanium({ variable: "--font-blanka", subsets: ["latin"], weight: ["800"], display: "swap" });
const rqnd = Michroma({ variable: "--font-rqnd", subsets: ["latin"], weight: "400", display: "swap" });
const neotech = Exo_2({ variable: "--font-neotech", subsets: ["latin"], weight: ["300", "400", "600"], display: "swap" });

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "KAS MUN Revived – bring it back", template: "%s · KAS MUN Revived" },
  description: "vote for the one committee you want back at kas mun revived.",
  openGraph: { title: "KAS MUN Revived – bring it back", description: "vote for the one committee you want back.", images: ["/brand/avatar.png"] },
  icons: { icon: "/brand/avatar.png" },
};

export const viewport: Viewport = { themeColor: "#260bcf", width: "device-width", initialScale: 1 };

// Runs before paint: the boot intro plays once per browser session.
const bootScript = `try{if(sessionStorage.getItem('kb')||matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.dataset.booted='1'}sessionStorage.setItem('kb','1')}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${blanka.variable} ${rqnd.variable} ${neotech.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <a href="#main" className="sr-only-focusable btn btn-gold fixed left-3 top-3 z-[70]">
          skip to content
        </a>
        <BootIntro />
        {children}
      </body>
    </html>
  );
}
