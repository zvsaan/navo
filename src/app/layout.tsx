import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import DaftarSW from "@/components/DaftarSW";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--nf-jakarta", display: "swap" });

const URL_SITUS = process.env.NEXT_PUBLIC_SITE_URL || "https://navo.fauzyy.my.id";

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITUS),
  title: { default: "Navo — Rute KRL, MRT, LRT, TransJakarta & Bus Bodetabek", template: "%s · Navo" },
  description: "Cari rute tercepat & termurah, jadwal KRL, panduan peron transit, peta wilayah, tarif JakLingko, dan cuaca Jabodetabek (KRL, MRT, LRT, TransJakarta, Mikrotrans, Bus Tayo, BisKita).",
  keywords: ["rute KRL", "rute MRT Jakarta", "LRT Jabodebek", "LRT Jakarta", "TransJakarta", "Mikrotrans", "JakLingko", "Bus Tayo", "BisKita Depok", "peta transportasi Jabodetabek", "Navo"],
  applicationName: "Navo",
  appleWebApp: { capable: true, title: "Navo", statusBarStyle: "default" },
  icons: { icon: [{ url: "/favicon-32.png", sizes: "32x32" }, { url: "/icon-192.png", sizes: "192x192" }], apple: "/apple-touch-icon.png" },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: URL_SITUS,
    siteName: "Navo",
    title: "Navo — Rute KRL, MRT, LRT, TransJakarta & Bus Bodetabek",
    description: "Perencana rute multi-moda Jabodetabek: KRL, MRT, LRT, TransJakarta, Mikrotrans, Bus Kota Bodetabek, panduan peron transit & info cuaca.",
    images: [{ url: "/icon-512.png", width: 512, height: 512, alt: "Navo Jabodetabek" }],
  },
  twitter: {
    card: "summary",
    title: "Navo — Rute KRL, MRT, LRT & TransJakarta Jabodetabek",
    description: "Cari rute tercepat & termurah, jadwal KRL, panduan peron transit & peta transportasi Jabodetabek.",
    images: ["/icon-512.png"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#F5F8FC",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const SKRIP_TEMA = `(function(){try{var t=localStorage.getItem("navo-tema");if(t!=="gelap"&&t!=="terang"){t=matchMedia("(prefers-color-scheme:dark)").matches?"gelap":"terang";}document.documentElement.dataset.tema=t;document.documentElement.style.colorScheme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.content=t==="gelap"?"#0F172A":"#F5F8FC";}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={jakarta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKRIP_TEMA }} />
      </head>
      <body>
        {children}
        <DaftarSW />
      </body>
    </html>
  );
}
